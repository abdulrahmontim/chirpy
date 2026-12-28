import { db } from "../index.js";
import { asc, eq, desc } from "drizzle-orm";
import { NewChirp, chirps } from "../schema.js";



export async function createChirp(chirp: NewChirp) {
  const [result] = await db
    .insert(chirps)
    .values(chirp)
    .returning();
  return result;
}

export async function getAllChirps(authorId?: string, sort: "asc" | "desc" = "desc") {
  const result = await db.select().from(chirps).where(authorId ? eq(chirps.userId, authorId) : undefined).orderBy(sort === "desc" ? desc(chirps.createdAt) : asc(chirps.createdAt));
  return result;
}

export async function getChirp(chirpId: string) {
  const [result] = await db.select().from(chirps).where(eq(chirps.id, chirpId));
  return result;
}

export async function deleteChirp(chirpId: string) {
  const [result] = await db.delete(chirps).where(eq(chirps.id, chirpId)).returning();
  return result;
}