import type { Request, Response } from "express";
import { BadRequestError } from "./errors.js";
import { getUser } from "../db/queries/users.js";
import { NewChirp } from "../db/schema.js";
import { createChirp } from "../db/queries/chirps.js";


export function _validateChirp(body: string): string {
    if (!body || typeof body !== "string") {
        throw new BadRequestError("Invalid chirp body");
    }

    if (body.length > 140) {
        throw new BadRequestError("Chirp is too long. Max length is 140");
    }

    const words = body.split(" ");
    const profaneWords = ["kerfuffle", "sharbert", "fornax"];

    for (let i = 0; i < words.length; i++) {
        if (profaneWords.includes(words[i].toLowerCase())) {
            words[i] = "****";
        }
    }
    const cleanedBody = words.join(" ");
    return cleanedBody;
}

export async function handlerChirps(req: Request, res: Response) {
    res.header("Content-Type", "application/json; charset=utf-8");

    const cleanedBody = _validateChirp(req.body.body);
    const userId = req.body.userId;

    if (!userId || typeof userId !== "string") {
        throw new BadRequestError("User ID is required");
    }

    const user = await getUser(userId);
    if (!user) {
        throw new BadRequestError("User not found");
    }
    
    const chirp: NewChirp = {
        body: cleanedBody,
        userId: userId
    };

    const newChirp = await createChirp(chirp);
    return res.status(201).json({
        id: newChirp.id,
        body: newChirp.body,
        userId: newChirp.userId,
        createdAt: newChirp.createdAt,
        updatedAt: newChirp.updatedAt
    });
}
