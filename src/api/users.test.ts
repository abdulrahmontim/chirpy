import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { handlerLogin } from "./users.js";
import { UnauthorizedError } from "./errors.js";
import { hashPassword, validateJWT } from "../auth.js";
import { saveRefreshToken } from "../db/queries/tokens.js";
import { getUserByEmail } from "../db/queries/users.js";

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
