import type { Request, Response } from "express";
import { config } from "../config.js";


export function handlerMetrics(req: Request, res: Response) {
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send(`Hits: ${config.fileServerHits}`);
}

export function handlerReset(req: Request, res: Response) {
    config.fileServerHits = 0;
    res.write("Hits reset to 0");
    res.end();
}