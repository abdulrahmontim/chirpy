import type { Request, Response } from "express";
import { BadRequestError } from "./errors.js";


export function handlerChirpsValidate(req: Request, res: Response) {
    res.header("Content-Type", "application/json; charset=utf-8");


    if (!req.body || typeof req.body.body !== "string") {
        res.status(400).send(JSON.stringify({ error: "Something went wrong" }));
        return;
    }

    if (req.body.body.length > 140) {
        throw new BadRequestError("Chirp is too long. Max length is 140");
    }

    const words = req.body.body.split(" ");
    const profaneWords = ["kerfuffle", "sharbert", "fornax"];

    for (let i = 0; i < words.length; i++) {
        if (profaneWords.includes(words[i].toLowerCase())) {
            words[i] = "****";
        }
    }
    const cleanedBody = words.join(" ");
    res.status(200).send(JSON.stringify({ cleanedBody }));
}