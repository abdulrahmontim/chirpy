import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import { handlerChirps } from "./chirps.js";
import { BadRequestError, UnauthorizedError } from "./errors.js";
import { makeJWT } from "../auth.js";
import { createChirp } from "../db/queries/chirps.js";
import { getUser } from "../db/queries/users.js";

// Replace the config and database so the tests need no .env file or Postgres
vi.mock("../config.js", () => ({ config: { jwt: { secret: "test-secret" } } }));
vi.mock("../db/queries/chirps.js", () => ({
  createChirp: vi.fn(),
  getAllChirps: vi.fn(),
  getChirp: vi.fn(),
}));
vi.mock("../db/queries/users.js", () => ({ getUser: vi.fn() }));

const secret = "test-secret";
const userId = "user-123";

function mockRequest(token: string | undefined, body: unknown): Request {
  const header = token === undefined ? undefined : `Bearer ${token}`;
  return { get: () => header, body } as unknown as Request;
}

function mockResponse() {
  const res = { header: vi.fn(), status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

function post(token: string | undefined, body: unknown, res = mockResponse()) {
  return handlerChirps(mockRequest(token, body), res as unknown as Response);
}

describe("handlerChirps", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getUser).mockResolvedValue({ id: userId } as never);
    vi.mocked(createChirp).mockImplementation(
      async (chirp) => ({ id: "chirp-1", ...chirp }) as never
    );
  });

  it("should create a chirp for the user in the token", async () => {
    const res = mockResponse();
    await post(makeJWT(userId, 60, secret), { body: "hello fornax" }, res);

    expect(createChirp).toHaveBeenCalledWith({ body: "hello ****", userId });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("should ignore a userId sent in the request body", async () => {
    await post(makeJWT(userId, 60, secret), { body: "hello", userId: "someone-else" });

    expect(createChirp).toHaveBeenCalledWith({ body: "hello", userId });
  });

  it.each([
    ["missing", undefined],
    ["malformed", "not-a-jwt"],
    ["expired", makeJWT(userId, -10, secret)],
    ["signed with the wrong secret", makeJWT(userId, 60, "wrong-secret")],
  ])("should reject a token that is %s", async (_case, token) => {
    await expect(post(token, { body: "hello" })).rejects.toThrow(UnauthorizedError);
    expect(createChirp).not.toHaveBeenCalled();
  });

  it("should reject a chirp longer than 140 characters", async () => {
    const token = makeJWT(userId, 60, secret);

    await expect(post(token, { body: "a".repeat(141) })).rejects.toThrow(BadRequestError);
    expect(createChirp).not.toHaveBeenCalled();
  });
});
