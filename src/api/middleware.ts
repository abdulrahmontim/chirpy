import { type Response, type Request, type NextFunction } from "express";
import { config } from "../config.js";
import {
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} from "./errors.js";


export const middlewareLogResponse = (req: Request, res: Response, next: NextFunction): void => {
    res.on("finish", () => {
        const statusCode = res.statusCode;

        if (statusCode !== 200) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }

    });
    next();
}

export function middlewareMetricsInc(
    req: Request,
    res: Response,
    next: NextFunction
) {
    config.api.fileServerHits++;
    next();
}

export function errorHandler(
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
) {
    if (err instanceof BadRequestError) {
        res.status(400).json({ error: err.message });
    } else if (err instanceof UnauthorizedError) {
        res.status(401).json({ error: err.message });
    } else if (err instanceof ForbiddenError) {
        res.status(403).json({ error: err.message });
    } else if (err instanceof NotFoundError) {
        res.status(404).json({ error: err.message });
    } else if (err instanceof ConflictError) {
        res.status(409).json({ error: err.message });
    } else if ("type" in err && err.type === "entity.parse.failed") {
        res.status(400).json({ error: "Request body is not valid JSON" });
    } else if ("type" in err && err.type === "entity.too.large") {
        res.status(413).json({ error: "Request body is too large" });
    } else {
        console.log(err);
        res.status(500).json({ error: "Something went wrong on our end"})
    }
}