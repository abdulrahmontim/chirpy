import { getBearerToken, makeJWT } from "../auth.js";
import type { Request, Response } from "express";
import { getRefreshToken, revokeRefreshToken } from "../db/queries/tokens.js";
import { UnauthorizedError } from "./errors.js";
import { config } from "../config.js";


export async function handlerRefreshToken(req: Request, res: Response) {
    const token = getBearerToken(req);
    const tokenRecord = await getRefreshToken(token);

    if (!tokenRecord || tokenRecord.revokedAt !== null || tokenRecord.expiresAt < new Date()) {
        throw new UnauthorizedError("Invalid or expired refresh token");
    }

    const accessToken = makeJWT(
        tokenRecord.userId,
        config.jwt.accessTokenExpiryTime,
        config.jwt.secret
    )

    res.status(200).json({
        token: accessToken
    })

}

export async function handlerRevokeRefreshToken(req: Request, res: Response) {
    const token = getBearerToken(req);
    await revokeRefreshToken(token);
    res.status(204).send();
}