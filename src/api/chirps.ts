import type { Request, Response } from "express";
import { BadRequestError, NotFoundError, UnauthorizedError, ForbiddenError } from "./errors.js";
import { getUser } from "../db/queries/users.js";
import { NewChirp } from "../db/schema.js";
import { createChirp, getAllChirps, getChirp, deleteChirp } from "../db/queries/chirps.js";
import { getBearerToken, validateJWT } from "../auth.js";
import { config } from "../config.js";


export const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;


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

    const token = getBearerToken(req);
    const userId = validateJWT(token, config.jwt.secret);

    if (!userId || typeof userId !== "string") {
        throw new UnauthorizedError("Invalid JWT");
    }

    const cleanedBody = _validateChirp(req.body?.body);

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
    let authorId = "";
    let authorIdQuery = req.query.authorId;
    if (typeof authorIdQuery === "string") {
        authorId = authorIdQuery;
    }

    let sort = "asc";
    let sortQuery = req.query.sort;
    if (typeof sortQuery === "string") {
        sort = sortQuery;
    }

    if (sort !== "asc" && sort !== "desc") {
        throw new BadRequestError("Invalid sort parameter. Must be 'asc' or 'desc'");
    }

    if (authorId && !UUID_PATTERN.test(authorId)) {
        throw new BadRequestError("Invalid authorId");
    }

    const chirps = await getAllChirps(authorId ? authorId : undefined, sort as "asc" | "desc");
    res.status(200).json(chirps);
}

export async function handlerGetChirp(req: Request, res: Response) {
    const chirpId = req.params.chirpId;

    if (typeof chirpId !== "string" || !UUID_PATTERN.test(chirpId)) {
        throw new BadRequestError("Invalid chirp ID");
    }

    const chirp = await getChirp(chirpId);
    if (!chirp) {
        throw new NotFoundError("Chirp not found");
    }

    res.status(200).json(chirp);
}

export async function handlerDeleteChirp(req: Request, res: Response) {
    const chirpId = req.params.chirpId;

    if (typeof chirpId !== "string" || !UUID_PATTERN.test(chirpId)) {
        throw new BadRequestError("Invalid chirp ID");
    }

    const token = getBearerToken(req);
    const userId = validateJWT(token, config.jwt.secret);

    if (!userId || typeof userId !== "string") {
        throw new UnauthorizedError("Invalid JWT");
    }

    const chirp = await getChirp(chirpId);
    if (!chirp) {
        throw new NotFoundError("Chirp not found");
    }

    if (chirp.userId !== userId) {
        throw new ForbiddenError("You are not authorized to delete this chirp");
    }

    await deleteChirp(chirpId);
    res.status(204).send();
}