import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { handlerLogin } from "./users.js";
import { BadRequestError, UnauthorizedError } from "./errors.js";
import { hashPassword, validateJWT } from "../auth.js";
import { getUserByEmail } from "../db/queries/users.js";

// Replace the config and database so the tests need no .env file or Postgres
vi.mock("../config.js", () => ({ config: { jwt: { secret: "test-secret" } } }));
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

  it.each([
    ["default to one hour", undefined, 3600],
    ["use a shorter requested time", 60, 60],
    ["cap a longer requested time at one hour", 7200, 3600],
  ])("should %s for token expiry", async (_case, expiresInSeconds, expected) => {
    const { body } = await login({ ...credentials, expiresInSeconds });

    expect(lifetime(body.token)).toBe(expected);
  });

  it.each([0, -5, "60"])("should reject an expiry of %j", async (expiresInSeconds) => {
    await expect(login({ ...credentials, expiresInSeconds })).rejects.toThrow(BadRequestError);
  });

  it("should reject a wrong password", async () => {
    await expect(login({ ...credentials, password: "wrong" })).rejects.toThrow(UnauthorizedError);
  });

  it("should reject an unknown email", async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(undefined as never);

    await expect(login(credentials)).rejects.toThrow(UnauthorizedError);
  });
});
