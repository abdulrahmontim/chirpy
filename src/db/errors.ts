import { DrizzleQueryError } from "drizzle-orm";
import postgres from "postgres";


const UNIQUE_VIOLATION = "23505";

export function isUniqueViolation(err: unknown): boolean {
    return err instanceof DrizzleQueryError
        && err.cause instanceof postgres.PostgresError
        && err.cause.code === UNIQUE_VIOLATION;
}
