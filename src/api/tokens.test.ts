import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import { handlerRefreshToken, handlerRevokeRefreshToken } from "./tokens.js";
import { UnauthorizedError } from "./errors.js";
import { validateJWT } from "../auth.js";
import { getRefreshToken, revokeRefreshToken } from "../db/queries/tokens.js";

vi.mock("../config.js", () => ({
  config: { jwt: { secret: "test-secret", accessTokenExpiryTime: 3600 } },
}));
vi.mock("../db/queries/tokens.js", () => ({
  getRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn(),
}));

const activeToken = {
  token: "refresh-token",
  userId: "user-123",
  expiresAt: new Date(Date.now() + 60_000),
  revokedAt: null,
};

function mockRequest(header: string | undefined = "Bearer refresh-token"): Request {
  return { get: () => header } as unknown as Request;
}

function mockResponse() {
  const res = { status: vi.fn(), json: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("handlerRefreshToken", () => {
  it("should return a new access token for the token's owner", async () => {
    vi.mocked(getRefreshToken).mockResolvedValue(activeToken as never);
    const res = mockResponse();
    await handlerRefreshToken(mockRequest(), res as unknown as Response);

    expect(getRefreshToken).toHaveBeenCalledWith("refresh-token");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(validateJWT(res.json.mock.calls[0][0].token, "test-secret")).toBe("user-123");
  });

  it.each([
    ["unknown", undefined],
    ["revoked", { ...activeToken, revokedAt: new Date() }],
    ["expired", { ...activeToken, expiresAt: new Date(Date.now() - 1000) }],
  ])("should reject a refresh token that is %s", async (_case, record) => {
    vi.mocked(getRefreshToken).mockResolvedValue(record as never);

    await expect(
      handlerRefreshToken(mockRequest(), mockResponse() as unknown as Response)
    ).rejects.toThrow(UnauthorizedError);
  });

  it("should reject a request without a token", async () => {
    await expect(
      handlerRefreshToken(mockRequest(""), mockResponse() as unknown as Response)
    ).rejects.toThrow(UnauthorizedError);
    expect(getRefreshToken).not.toHaveBeenCalled();
  });
});

describe("handlerRevokeRefreshToken", () => {
  it("should revoke the token and return no content", async () => {
    const res = mockResponse();
    await handlerRevokeRefreshToken(mockRequest(), res as unknown as Response);

    expect(revokeRefreshToken).toHaveBeenCalledWith("refresh-token");
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it("should reject a request without a token", async () => {
    await expect(
      handlerRevokeRefreshToken(mockRequest(""), mockResponse() as unknown as Response)
    ).rejects.toThrow(UnauthorizedError);
    expect(revokeRefreshToken).not.toHaveBeenCalled();
  });
});
