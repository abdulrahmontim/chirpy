import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import { handlerChirps, handlerDeleteChirp, handlerGetAllChirps, handlerGetChirp } from "./chirps.js";
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from "./errors.js";
import { makeJWT } from "../auth.js";
import { createChirp, deleteChirp, getAllChirps, getChirp } from "../db/queries/chirps.js";
import { getUser } from "../db/queries/users.js";

// Replace the config and database so the tests need no .env file or Postgres
vi.mock("../config.js", () => ({ config: { jwt: { secret: "test-secret" } } }));
vi.mock("../db/queries/chirps.js", () => ({
  createChirp: vi.fn(),
  deleteChirp: vi.fn(),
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

  it.each([
    ["body", undefined],
    ["text", {}],
  ])("should reject a request without a %s", async (_name, body) => {
    const token = makeJWT(userId, 60, secret);

    await expect(post(token, body)).rejects.toThrow(BadRequestError);
    expect(createChirp).not.toHaveBeenCalled();
  });

  it("should reject a chirp longer than 140 characters", async () => {
    const token = makeJWT(userId, 60, secret);

    await expect(post(token, { body: "a".repeat(141) })).rejects.toThrow(BadRequestError);
    expect(createChirp).not.toHaveBeenCalled();
  });
});

describe("handlerGetAllChirps", () => {
  const authorId = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";
  const savedChirps = [{ id: "chirp-1", body: "hello", userId: authorId }];

  async function list(query: Record<string, unknown>) {
    const res = mockResponse();
    await handlerGetAllChirps({ query } as unknown as Request, res as unknown as Response);
    return res;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAllChirps).mockResolvedValue(savedChirps as never);
  });

  it("should list every chirp, oldest first, by default", async () => {
    const res = await list({});

    expect(getAllChirps).toHaveBeenCalledWith(undefined, "asc");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(savedChirps);
  });

  it.each(["asc", "desc"])("should sort by %s when asked", async (sort) => {
    await list({ sort });

    expect(getAllChirps).toHaveBeenCalledWith(undefined, sort);
  });

  it("should filter by author without needing a sort", async () => {
    await list({ authorId });

    expect(getAllChirps).toHaveBeenCalledWith(authorId, "asc");
  });

  it("should combine the author filter and sort", async () => {
    await list({ authorId, sort: "desc" });

    expect(getAllChirps).toHaveBeenCalledWith(authorId, "desc");
  });

  it.each([
    ["sort", { sort: "newest" }],
    ["authorId", { authorId: "not-a-uuid" }],
  ])("should reject an invalid %s", async (_name, query) => {
    await expect(list(query)).rejects.toThrow(BadRequestError);
    expect(getAllChirps).not.toHaveBeenCalled();
  });
});

describe("handlerGetChirp", () => {
  const chirpId = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";

  async function get(id: string) {
    const res = mockResponse();
    const req = { params: { chirpId: id } } as unknown as Request;
    await handlerGetChirp(req, res as unknown as Response);
    return res;
  }

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should return the chirp", async () => {
    const chirp = { id: chirpId, body: "hello", userId };
    vi.mocked(getChirp).mockResolvedValue(chirp as never);
    const res = await get(chirpId);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(chirp);
  });

  it("should reject a chirp that does not exist", async () => {
    await expect(get(chirpId)).rejects.toThrow(NotFoundError);
  });

  it("should reject an invalid ID without running a query", async () => {
    await expect(get("abc")).rejects.toThrow(BadRequestError);
    expect(getChirp).not.toHaveBeenCalled();
  });
});

describe("handlerDeleteChirp", () => {
  const chirpId = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";

  async function remove(token: string | undefined, id = chirpId) {
    const res = { status: vi.fn(), send: vi.fn() };
    res.status.mockReturnValue(res);
    const header = token === undefined ? undefined : `Bearer ${token}`;
    const req = { get: () => header, params: { chirpId: id } } as unknown as Request;
    await handlerDeleteChirp(req, res as unknown as Response);
    return res;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getChirp).mockResolvedValue({ id: chirpId, body: "hello", userId } as never);
  });

  it("should delete the author's own chirp", async () => {
    const res = await remove(makeJWT(userId, 60, secret));

    expect(deleteChirp).toHaveBeenCalledWith(chirpId);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it("should not delete someone else's chirp", async () => {
    await expect(remove(makeJWT("someone-else", 60, secret))).rejects.toThrow(ForbiddenError);
    expect(deleteChirp).not.toHaveBeenCalled();
  });

  it("should reject a request without a token", async () => {
    await expect(remove(undefined)).rejects.toThrow(UnauthorizedError);
    expect(deleteChirp).not.toHaveBeenCalled();
  });

  it("should reject a chirp that does not exist", async () => {
    vi.mocked(getChirp).mockResolvedValue(undefined as never);

    await expect(remove(makeJWT(userId, 60, secret))).rejects.toThrow(NotFoundError);
  });

  it("should reject an invalid ID without running a query", async () => {
    await expect(remove(makeJWT(userId, 60, secret), "abc")).rejects.toThrow(BadRequestError);
    expect(getChirp).not.toHaveBeenCalled();
  });
});
