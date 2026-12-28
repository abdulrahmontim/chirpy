import type { Request, Response } from "express";
import { upgradeToChirpyRed } from "../db/queries/users.js";
import { NotFoundError, UnauthorizedError } from "./errors.js";
import { UUID_PATTERN } from "./chirps.js";
import { getAPIKey } from "../auth.js";
import { config } from "../config.js";



export async function handlerPolkaWebhook(req: Request, res: Response) {
    const apiKey = getAPIKey(req);
    if (apiKey !== config.api.polkaKey) {
        throw new UnauthorizedError("Invalid API key");
    }

    const event = req.body?.event;
    const data = req.body?.data;

    if (event !== "user.upgraded") {
        res.status(204).send();
        return;
    }

    const userId = data?.userId;
    if (typeof userId !== "string" || !UUID_PATTERN.test(userId)) {
        throw new NotFoundError("Missing or invalid userId in webhook data");
    }

    const updatedUser = await upgradeToChirpyRed(userId);
    if (!updatedUser) {
        throw new NotFoundError(`User with ID ${userId} not found`);
    }
    res.status(204).send();
}