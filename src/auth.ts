import type { Request } from "express";
import * as argon2 from "argon2";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";
import { UnauthorizedError } from "./api/errors.js";
import crypto from "node:crypto";


type payload = Pick<JwtPayload, "iss" | "sub" | "iat" | "exp">;

export async function hashPassword(password: string): Promise<string> {
    const hash = await argon2.hash(password);
    return hash;
}

export async function checkPasswordHash(password: string, hash: string): Promise<boolean> {
    if (!hash.startsWith("$argon2")) {
        return false;
    }

    return await argon2.verify(hash, password);
}

export function makeJWT(userID: string, expiresIn: number, secret: string): string {
    const iat: number = Math.floor(Date.now() / 1000);
    const jwtPayload: payload = {
        iss: "chirpy",
        sub: userID,
        iat: iat,
        exp: iat + expiresIn
    }
    return jwt.sign(jwtPayload, secret);
}

export function validateJWT(tokenString: string, secret: string): string {
    let decoded: payload;

    try {
        decoded = jwt.verify(tokenString, secret) as JwtPayload;
    } catch (err) {
        throw new UnauthorizedError("Invalid token");
    }

    if (decoded.iss !== "chirpy") {
        throw new UnauthorizedError("Invalid issuer");
    }

    if (!decoded.sub) {
        throw new UnauthorizedError("No userID in the token");
    }

    return decoded.sub;
}

export function extractBearerToken(authorization: string | undefined): string {
    if (!authorization) {
        throw new UnauthorizedError("Invalid auth header")
    }

    const splitAuth = authorization.trim().split(/\s+/);
    if (splitAuth.length !== 2 || splitAuth[0] !== "Bearer") {
        throw new UnauthorizedError("Malformed authorization header");
    }

    return splitAuth[1];

}

export function getBearerToken(req: Request): string {
    const authHeader = req.get("Authorization");
    if (!authHeader) {
        throw new UnauthorizedError("Missing authorization header");
    }
    return extractBearerToken(authHeader);
}

export function makeRefreshToken() {
    return crypto.randomBytes(32).toString("hex");
}

export function getAPIKey(req: Request) {
    const authHeader = req.get("Authorization");
    if (!authHeader) {
        throw new UnauthorizedError("Missing authorization header");
    }
    const splitAuth = authHeader.trim().split(/\s+/);
    if (splitAuth.length !== 2 || splitAuth[0].toLowerCase() !== "apikey") {
        throw new UnauthorizedError("Malformed authorization header");
    }

    return splitAuth[1];
}