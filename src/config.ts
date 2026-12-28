import type { MigrationConfig } from "drizzle-orm/migrator";


process.loadEnvFile()


type Config = {
    jwt: JWTConfig;
    api: APIConfig;
    db: DBConfig;
}

type JWTConfig = {
    secret: string;
}

type APIConfig = {
    fileServerHits: number;
    port: number;
    platform: string;
};

type DBConfig = {
    url: string;
    migrationConfig: MigrationConfig;
}

function envOrThrow(key: string): string {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Environment variable ${key} is not set`)
    }
    return value;
}
const migrationConfig: MigrationConfig = {
    migrationsFolder: "./src/db/migrations"
};

export const config: Config = {
    jwt: {
        secret: envOrThrow("SECRET")
    },
    api: {
        fileServerHits: 0,
        port: Number(envOrThrow("PORT")),
        platform: envOrThrow("PLATFORM")
    },
    db: {
        url: envOrThrow("DB_URL"),
        migrationConfig: migrationConfig,
    }
}