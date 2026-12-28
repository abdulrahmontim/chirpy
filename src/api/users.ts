import type { Request, Response } from "express";
import { createUser, getUser, getUserByEmail, updateUser } from "../db/queries/users.js";
import { NewUser } from "../db/schema.js";
import { BadRequestError, ConflictError, UnauthorizedError } from "./errors.js";
import { hashPassword, checkPasswordHash, makeRefreshToken, getBearerToken } from "../auth.js";
import { makeJWT, validateJWT } from "../auth.js";
import { config } from "../config.js";
import { saveRefreshToken } from "../db/queries/tokens.js";
import { isUniqueViolation } from "../db/errors.js";


type UserResponse = Omit<NewUser, "hashedPassword">;

export async function handlerUsers(req: Request, res: Response) {
    const email = req.body?.email;
    const password = req.body?.password;

    if (!email || typeof email !== "string") {
        throw new BadRequestError("Email is required")
    }

    if (!password || typeof password !== "string") {
        throw new BadRequestError("Password is required")
    }

    const hashedPassword = await hashPassword(password);

    const user = await createUser({ email, hashedPassword });

    if (!user) {
        throw new ConflictError("Email already registered");
    }

    res.status(201).json({
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        isChirpyRed: user.isChirpyRed
    } satisfies UserResponse);
}

export async function handlerLogin(req: Request, res: Response) {
    const email = req.body?.email;
    const password = req.body?.password;

    if (!email || typeof email !== "string") {
        throw new BadRequestError("Email is required")
    }

    if (!password || typeof password !== "string") {
        throw new BadRequestError("Password is required")
    }

    const user = await getUserByEmail(email);
    if (!user) {
        throw new UnauthorizedError("Incorrect email or password")
    }

    const matching = await checkPasswordHash(password, user.hashedPassword);
    if (!matching) {
        throw new UnauthorizedError("Incorrect email or password")
    }

    const token = makeJWT(
        user.id, 
        config.jwt.accessTokenExpiryTime, 
        config.jwt.secret
    );
    const expiresAt = new Date(Date.now() + config.jwt.refreshTokenExpiryTime * 1000);
    const refreshToken = makeRefreshToken();
    const savedRefreshToken = await saveRefreshToken(user.id, refreshToken, expiresAt);
    if (!savedRefreshToken) {
        throw new Error("Could not save refresh token");
    }

    res.status(200).json({
        id: user.id,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        email: user.email,
        isChirpyRed: user.isChirpyRed,
        token: token,
        refreshToken: refreshToken
    } satisfies UserResponse & { token: string, refreshToken: string });

}

export async function handlerUsersUpdate(req: Request, res: Response) {
    const token = getBearerToken(req);
    const userId = validateJWT(token, config.jwt.secret);

    const { email, password } = req.body ?? {};

    if (!email || typeof email !== "string") {
        throw new BadRequestError("Email is required")
    }

    if (!password || typeof password !== "string") {
        throw new BadRequestError("Password is required")
    }

    const hashedPassword = await hashPassword(password);

    let updated;
    try {
        updated = await updateUser(userId, { email, hashedPassword });
    } catch (err) {
        if (isUniqueViolation(err)) {
            throw new ConflictError("Email already registered");
        }
        throw err;
    }

    if (!updated) {
        throw new UnauthorizedError("User not found");
    }

    res.status(200).json({
        id: updated.id,
        email: updated.email,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
        isChirpyRed: updated.isChirpyRed
    } satisfies UserResponse);
}