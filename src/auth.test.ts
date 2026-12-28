import { describe, it, expect, beforeAll } from "vitest";
import { makeJWT, validateJWT } from "./auth.js";
import { hashPassword, checkPasswordHash, extractBearerToken } from "./auth.js";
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