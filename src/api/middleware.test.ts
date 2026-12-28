import { describe, it, expect, vi } from "vitest";
import type { Request, Response } from "express";
import { errorHandler, middlewareMetricsInc } from "./middleware.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "./errors.js";
import { config } from "../config.js";

vi.mock("../config.js", () => ({ config: { api: { fileServerHits: 0 } } }));

function handle(err: Error) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn());
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}

describe("errorHandler", () => {
  it.each([
    [400, new BadRequestError("message")],
    [401, new UnauthorizedError("message")],
    [403, new ForbiddenError("message")],
    [404, new NotFoundError("message")],
    [409, new ConflictError("message")],
  ])("should respond with %i and the error message", (status, err) => {
    expect(handle(err)).toEqual({ status, body: { error: "message" } });
  });

  it("should respond with 400 when the body is not valid JSON", () => {
    const err = Object.assign(new SyntaxError("Unexpected token"), { type: "entity.parse.failed" });

    expect(handle(err)).toEqual({
      status: 400,
      body: { error: "Request body is not valid JSON" },
    });
  });

  it("should respond with 413 when the body is too large", () => {
    const err = Object.assign(new Error("request entity too large"), { type: "entity.too.large" });

    expect(handle(err)).toEqual({ status: 413, body: { error: "Request body is too large" } });
  });

  it("should log unexpected errors without exposing their details", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = new Error("database password is wrong");
    const { status, body } = handle(err);

    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("password");
    expect(log).toHaveBeenCalledWith(err);
    log.mockRestore();
  });
});

describe("middlewareMetricsInc", () => {
  it("should count the visit and continue", () => {
    const next = vi.fn();
    middlewareMetricsInc({} as Request, {} as Response, next);

    expect(config.api.fileServerHits).toBe(1);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
