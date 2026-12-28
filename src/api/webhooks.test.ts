import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import { handlerPolkaWebhook } from "./webhooks.js";
import { NotFoundError, UnauthorizedError } from "./errors.js";
import { upgradeToChirpyRed } from "../db/queries/users.js";

vi.mock("../config.js", () => ({
  config: { api: { polkaKey: "test-key" }, jwt: { secret: "test-secret" } },
}));
vi.mock("../db/queries/chirps.js", () => ({}));
vi.mock("../db/queries/users.js", () => ({ getUser: vi.fn(), upgradeToChirpyRed: vi.fn() }));

const userId = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";
const upgrade = { event: "user.upgraded", data: { userId } };

async function send(body: unknown, header: string | undefined = "ApiKey test-key") {
  const res = { status: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  const req = { get: () => header, body } as unknown as Request;
  await handlerPolkaWebhook(req, res as unknown as Response);
  return res;
}

describe("handlerPolkaWebhook", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(upgradeToChirpyRed).mockResolvedValue({ id: userId } as never);
  });

  it("should upgrade the user", async () => {
    const res = await send(upgrade);

    expect(upgradeToChirpyRed).toHaveBeenCalledWith(userId);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it("should acknowledge other events without upgrading anyone", async () => {
    const res = await send({ event: "user.payment_failed", data: { userId } });

    expect(upgradeToChirpyRed).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it.each([
    ["missing", ""],
    ["wrong", "ApiKey wrong-key"],
  ])("should reject an API key that is %s", async (_case, header) => {
    await expect(send(upgrade, header)).rejects.toThrow(UnauthorizedError);
    expect(upgradeToChirpyRed).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", {}],
    ["not a UUID", { userId: "abc" }],
  ])("should reject a user ID that is %s", async (_case, data) => {
    await expect(send({ event: "user.upgraded", data })).rejects.toThrow(NotFoundError);
    expect(upgradeToChirpyRed).not.toHaveBeenCalled();
  });

  it("should reject a user that does not exist", async () => {
    vi.mocked(upgradeToChirpyRed).mockResolvedValue(undefined as never);

    await expect(send(upgrade)).rejects.toThrow(NotFoundError);
  });
});
