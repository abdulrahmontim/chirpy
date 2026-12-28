import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { ForbiddenError } from "./errors.js";
import { resetUsers } from "../db/queries/users.js";


export function handlerMetrics(req: Request, res: Response) {
    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(`
        <html>
            <body>
                <h1>Welcome, Chirpy Admin</h1>
                <p>Chirpy has been visited ${config.api.fileServerHits} times!</p>
            </body>
        </html>`);
}

export async function handlerReset(req: Request, res: Response, next: NextFunction) {
    try {
        if (config.api.platform !== "dev") {
            throw new ForbiddenError("Only available during dev");
        }
        config.api.fileServerHits = 0;
        await resetUsers();
        res.status(200).send("Hits reset to 0 and all users deleted");
    } catch (err) {
        next(err);
    }
}