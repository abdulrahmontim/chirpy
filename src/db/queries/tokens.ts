import { db } from "../index.js";
import { eq } from "drizzle-orm";
import { refreshTokens } from "../schema.js";


export async function saveRefreshToken(userId: string, token: string, expiresAt: Date) {
    const [result] = await db.insert(refreshTokens).values({
        userId,
        token,
        expiresAt,
        revokedAt: null,
    }).returning();
    
    return result
}

export async function getRefreshToken(token: string) {
    const [result] = await db.select().from(refreshTokens).where(eq(refreshTokens.token, token));
    return result;
}

export async function revokeRefreshToken(token: string) {
    const [result] = await db
        .update(refreshTokens)
        .set({
        revokedAt: new Date(),
        updatedAt: new Date()
    })
        .where(eq(refreshTokens.token, token))
        .returning();
        
    return result;
}