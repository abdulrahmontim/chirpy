import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Request, Response } from "express";
import { handlerMetrics, handlerReset } from "./metrics.js";
import { ForbiddenError } from "./errors.js";
import { config } from "../config.js";
import { resetUsers } from "../db/queries/users.js";

vi.mock("../config.js", () => ({ config: { api: { fileServerHits: 0, platform: "dev" } } }));
vi.mock("../db/queries/users.js", () => ({ resetUsers: vi.fn() }));

function mockResponse() {
  const res = { set: vi.fn(), status: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

beforeEach(() => {
  vi.resetAllMocks();
  config.api.fileServerHits = 5;
  config.api.platform = "dev";
});

describe("handlerMetrics", () => {
  it("should show the visit count", () => {
    const res = mockResponse();
    handlerMetrics({} as Request, res as unknown as Response);

    expect(res.send.mock.calls[0][0]).toContain("Chirpy has been visited 5 times!");
  });
});

describe("handlerReset", () => {
  it("should delete all users and reset the visit count in dev", async () => {
    const res = mockResponse();
    const next = vi.fn();
    await handlerReset({} as Request, res as unknown as Response, next);

    expect(resetUsers).toHaveBeenCalledTimes(1);
    expect(config.api.fileServerHits).toBe(0);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it("should change nothing outside dev", async () => {
    config.api.platform = "production";
    const next = vi.fn();
    await handlerReset({} as Request, mockResponse() as unknown as Response, next);

    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    expect(resetUsers).not.toHaveBeenCalled();
    expect(config.api.fileServerHits).toBe(5);
  });
});
