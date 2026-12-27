import type { Request, Response } from "express";
import { createUser, getUser, getUserByEmail } from "../db/queries/users.js";
import { NewUser } from "../db/schema.js";
import { BadRequestError, UnauthorizedError } from "./errors.js";
import { hashPassword, checkPasswordHash } from "../auth.js";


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
        throw new Error("Could not create user");
    }

    res.status(201).json({
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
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

    res.status(200).json({
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    } satisfies UserResponse);

}
