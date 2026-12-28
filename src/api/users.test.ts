import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";
import { handlerLogin, handlerUsers, handlerUsersUpdate } from "./users.js";
import { BadRequestError, ConflictError, UnauthorizedError } from "./errors.js";
import { checkPasswordHash, hashPassword, makeJWT, validateJWT } from "../auth.js";
import { saveRefreshToken } from "../db/queries/tokens.js";
import { createUser, getUserByEmail, updateUser } from "../db/queries/users.js";

// Replace the config and database so the tests need no .env file or Postgres
vi.mock("../config.js", () => ({
  config: {
    jwt: {
      secret: "test-secret",
      accessTokenExpiryTime: 3600,
      refreshTokenExpiryTime: 60 * 24 * 60 * 60,
    },
  },
}));
vi.mock("../db/queries/tokens.js", () => ({ saveRefreshToken: vi.fn() }));
vi.mock("../db/queries/users.js", () => ({
  createUser: vi.fn(),
  getUser: vi.fn(),
  getUserByEmail: vi.fn(),
  updateUser: vi.fn(),
}));

const secret = "test-secret";
const credentials = { email: "user@example.com", password: "correctPassword123!" };

async function login(body: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  await handlerLogin({ body } as Request, res as unknown as Response);
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}

function lifetime(token: string): number {
  const { iat, exp } = jwt.decode(token) as JwtPayload;
  return exp! - iat!;
}

describe("handlerLogin", () => {
  let hashedPassword: string;

  beforeAll(async () => {
    hashedPassword = await hashPassword(credentials.password);
  });

  beforeEach(() => {
    vi.mocked(saveRefreshToken).mockReset().mockImplementation(
      async (userId, token, expiresAt) => ({ userId, token, expiresAt }) as never
    );
    vi.mocked(getUserByEmail).mockResolvedValue({
      id: "user-123",
      email: credentials.email,
      hashedPassword,
    } as never);
  });

  it("should return a valid token and never the password hash", async () => {
    const { status, body } = await login(credentials);

    expect(status).toBe(200);
    expect(validateJWT(body.token, secret)).toBe("user-123");
    expect(body).not.toHaveProperty("hashedPassword");
  });

  it("should return an access token that lasts one hour", async () => {
    const { body } = await login(credentials);

    expect(lifetime(body.token)).toBe(3600);
  });

  it("should save and return a refresh token that lasts 60 days", async () => {
    const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;
    const before = Date.now();
    const { body } = await login(credentials);
    const after = Date.now();

    expect(saveRefreshToken).toHaveBeenCalledTimes(1);
    const [userId, token, expiresAt] = vi.mocked(saveRefreshToken).mock.calls[0];
    expect(userId).toBe("user-123");
    expect(token).toBe(body.refreshToken);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + sixtyDaysMs);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + sixtyDaysMs);
  });

  it("should reject a wrong password without saving a refresh token", async () => {
    await expect(login({ ...credentials, password: "wrong" })).rejects.toThrow(UnauthorizedError);
    expect(saveRefreshToken).not.toHaveBeenCalled();
  });

  it("should reject an unknown email", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(undefined as never);

    await expect(login(credentials)).rejects.toThrow(UnauthorizedError);
  });
});

describe("handlerUsers", () => {
  async function register(body: unknown) {
    const res = { status: vi.fn(), json: vi.fn() };
    res.status.mockReturnValue(res);
    await handlerUsers({ body } as Request, res as unknown as Response);
    return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
  }

  beforeEach(() => {
    vi.mocked(createUser).mockReset().mockImplementation(
      async (user) => ({ id: "user-123", isChirpyRed: false, ...user }) as never
    );
  });

  it("should create a user and store only a hash of the password", async () => {
    const { status, body } = await register(credentials);

    expect(status).toBe(201);
    expect(body).toMatchObject({ id: "user-123", email: credentials.email, isChirpyRed: false });
    expect(body).not.toHaveProperty("hashedPassword");

    const { hashedPassword } = vi.mocked(createUser).mock.calls[0][0];
    expect(await checkPasswordHash(credentials.password, hashedPassword!)).toBe(true);
  });

  it.each([
    ["a missing email", { password: "pw" }],
    ["a missing password", { email: "user@example.com" }],
    ["a password that is not text", { email: "user@example.com", password: 12345 }],
    ["a missing body", undefined],
  ])("should reject %s", async (_case, body) => {
    await expect(register(body)).rejects.toThrow(BadRequestError);
    expect(createUser).not.toHaveBeenCalled();
  });

  it("should reject an email that is already registered", async () => {
    vi.mocked(createUser).mockResolvedValue(undefined as never);

    await expect(register(credentials)).rejects.toThrow(ConflictError);
  });
});

describe("handlerUsersUpdate", () => {
  const changes = { email: "new@example.com", password: "newPassword123!" };

  async function update(body: unknown, token: string | undefined = makeJWT("user-123", 60, secret)) {
    const res = { status: vi.fn(), json: vi.fn() };
    res.status.mockReturnValue(res);
    const header = token ? `Bearer ${token}` : undefined;
    const req = { get: () => header, body } as unknown as Request;
    await handlerUsersUpdate(req, res as unknown as Response);
    return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
  }

  beforeEach(() => {
    vi.mocked(updateUser).mockReset().mockImplementation(
      async (id, updates) => ({ id, isChirpyRed: false, ...updates }) as never
    );
  });

  it("should update the user in the token and hash the new password", async () => {
    const { status, body } = await update(changes);

    expect(status).toBe(200);
    expect(body).toMatchObject({ id: "user-123", email: changes.email });
    expect(body).not.toHaveProperty("hashedPassword");

    const [userId, updates] = vi.mocked(updateUser).mock.calls[0];
    expect(userId).toBe("user-123");
    expect(await checkPasswordHash(changes.password, updates.hashedPassword!)).toBe(true);
  });

  it.each([
    ["missing", ""],
    ["invalid", "not-a-jwt"],
  ])("should reject a token that is %s", async (_case, token) => {
    await expect(update(changes, token)).rejects.toThrow(UnauthorizedError);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it.each([
    ["a missing email", { password: "pw" }],
    ["an email that is not text", { email: 5, password: "pw" }],
    ["a missing password", { email: "new@example.com" }],
    ["a password that is not text", { email: "new@example.com", password: 12345 }],
  ])("should reject %s", async (_case, body) => {
    await expect(update(body)).rejects.toThrow(BadRequestError);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("should reject an email that belongs to someone else", async () => {
    const taken = new postgres.PostgresError({ code: "23505" } as never);
    vi.mocked(updateUser).mockRejectedValue(new DrizzleQueryError("update users", [], taken));

    await expect(update(changes)).rejects.toThrow(ConflictError);
  });

  it("should not hide other database errors", async () => {
    vi.mocked(updateUser).mockRejectedValue(new Error("connection lost"));

    await expect(update(changes)).rejects.toThrow("connection lost");
  });

  it("should reject a token for a user that no longer exists", async () => {
    vi.mocked(updateUser).mockResolvedValue(undefined as never);

    await expect(update(changes)).rejects.toThrow(UnauthorizedError);
  });
});
