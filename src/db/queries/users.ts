import { db } from "../index.js";
import { eq } from "drizzle-orm";
import { NewUser, users } from "../schema.js";


type updateUser = Partial<Pick<NewUser, "email" | "hashedPassword">>;

export async function createUser(user: NewUser) {
  const [result] = await db
    .insert(users)
    .values(user)
    .onConflictDoNothing()
    .returning();
  return result;
}

export async function resetUsers() {
  await db.delete(users);
}

export async function getUser(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  return user;
}

export async function getUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email))
  return user;
}

export async function updateUser(userId: string, updates: updateUser) {
  const [user] = await db.update(users).set(updates).where(eq(users.id, userId)).returning();
  return user;

}

export async function upgradeToChirpyRed(userId: string) {
  const [user] = await db.update(users).set({ isChirpyRed: true }).where(eq(users.id, userId)).returning();
  return user;
}