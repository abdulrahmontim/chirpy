import { type Response, type Request, type NextFunction } from "express";

export const middlewareLogResponse = (req: Request, res: Response, next: NextFunction): void => {
    res.on("finish", () => {
        const statusCode = res.statusCode;

        if (statusCode !== 200) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }

    });
    next();
}

