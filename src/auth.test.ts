import { describe, it, expect, beforeAll } from "vitest";
import type { Request } from "express";
import { makeJWT, validateJWT } from "./auth.js";
import { hashPassword, checkPasswordHash, extractBearerToken, getBearerToken, getAPIKey } from "./auth.js";
import { UnauthorizedError } from "./api/errors.js";

describe("Password Hashing", () => {
  const password1 = "correctPassword123!";
  const password2 = "anotherPassword456!";
  let hash1: string;
  let hash2: string;

  beforeAll(async () => {
    hash1 = await hashPassword(password1);
    hash2 = await hashPassword(password2);
  });

  it("should return true for the correct password", async () => {
    const result = await checkPasswordHash(password1, hash1);
    expect(result).toBe(true);
  });

  it("should return false for an incorrect password", async () => {
    const result = await checkPasswordHash("wrongPassword", hash1);
    expect(result).toBe(false);
  });

  it("should return false when checking password1 against hash2", async () => {
    const result = await checkPasswordHash(password1, hash2);
    expect(result).toBe(false);
  });

  it("should return false when the stored value is not a hash", async () => {
    expect(await checkPasswordHash("unset", "unset")).toBe(false);
  });
});

describe("JWT Functions", () => {
  const secret = "super-secret-key";
  const wrongSecret = "wrong-secret-key";
  const userID = "user-123";
  let validToken: string;

  beforeAll(() => {
    validToken = makeJWT(userID, 3600, secret);
  });

  it("should validate a valid token", () => {
    const result = validateJWT(validToken, secret);
    expect(result).toBe(userID);
  });

  it("should throw an error for an invalid token string", () => {
    expect(() => validateJWT("invalid.token.string", secret)).toThrow();
  });

  it("should throw an error when the token is signed with a wrong secret", () => {
    expect(() => validateJWT(validToken, wrongSecret)).toThrow();
  });

  it("should throw an error for an expired token", () => {
    const expiredToken = makeJWT(userID, -10, secret);
    expect(() => validateJWT(expiredToken, secret)).toThrow();
  });
});

describe("extractBearerToken", () => {
  it("should extract the token from a valid header", () => {
    expect(extractBearerToken("Bearer my-token")).toBe("my-token");
    expect(extractBearerToken("  Bearer   my-token  ")).toBe("my-token");
  });

  it("should throw UnauthorizedError for invalid headers", () => {
    expect(() => extractBearerToken(undefined)).toThrow(UnauthorizedError);
    expect(() => extractBearerToken("")).toThrow(UnauthorizedError);
    expect(() => extractBearerToken("Basic my-token")).toThrow(UnauthorizedError);
    expect(() => extractBearerToken("Bearer ")).toThrow(UnauthorizedError);
  });
});

describe("getBearerToken", () => {
  const requestWith = (header?: string) =>
    ({ get: () => header }) as unknown as Request;

  it("should return the token from the Authorization header", () => {
    expect(getBearerToken(requestWith("Bearer my-token"))).toBe("my-token");
  });

  it("should throw UnauthorizedError when the header is missing or malformed", () => {
    expect(() => getBearerToken(requestWith())).toThrow(UnauthorizedError);
    expect(() => getBearerToken(requestWith("Basic my-token"))).toThrow(UnauthorizedError);
  });
});

describe("getAPIKey", () => {
  const requestWith = (header?: string) =>
    ({ get: () => header }) as unknown as Request;

  it("should return the key from the Authorization header", () => {
    expect(getAPIKey(requestWith("ApiKey my-key"))).toBe("my-key");
  });

  it.each([undefined, "", "ApiKey", "Bearer my-key", "ApiKey my key"])(
    "should reject the header %j",
    (header) => {
      expect(() => getAPIKey(requestWith(header))).toThrow(UnauthorizedError);
    }
  );
});
