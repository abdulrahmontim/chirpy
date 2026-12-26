import type { Request, Response } from "express";
import { createUser } from "../db/queries/users.js";
import { NewUser } from "../db/schema.js";
import { BadRequestError } from "./errors.js";


export async function handlerUsers(req: Request, res: Response) {
    const email = req.body?.email;

    if (!email || typeof email !== "string") {
        throw new BadRequestError("Email is required")
    }

    const user = await createUser({ email });
    if (!user) {
        throw new Error("Could not create user");
    }

    res.status(201).json({
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    });
}