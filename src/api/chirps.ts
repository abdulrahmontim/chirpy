import type { Request, Response } from "express";
import { BadRequestError, NotFoundError } from "./errors.js";
import { getUser } from "../db/queries/users.js";
import { NewChirp } from "../db/schema.js";
import { createChirp, getAllChirps, getChirp } from "../db/queries/chirps.js";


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

export async function handlerGetAllChirps(req: Request, res: Response) {
    const chirps = await getAllChirps();
    res.status(200).json(chirps);
}

export async function handlerGetChirp(req: Request, res: Response) {
    const chirpId = req.params.chirpId;

    if (!chirpId || typeof chirpId !== "string") {
        throw new BadRequestError("Chirp ID is required");
    }

    const chirp = await getChirp(chirpId);
    if (!chirp) {
        throw new NotFoundError("Chirp not found");
    }

    res.status(200).json(chirp);
}