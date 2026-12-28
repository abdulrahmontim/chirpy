import type { MigrationConfig } from "drizzle-orm/migrator";


process.loadEnvFile()


type Config = {
    jwt: JWTConfig;
    api: APIConfig;
    db: DBConfig;
}

type JWTConfig = {
    secret: string;
    accessTokenExpiryTime: number;
    refreshTokenExpiryTime: number;
}

type APIConfig = {
    fileServerHits: number;
    port: number;
    platform: string;
    polkaKey: string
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
        secret: envOrThrow("SECRET"),
        accessTokenExpiryTime: Number(process.env.ACCESS_TOKEN_EXPIRY_TIME) || 3600,
        refreshTokenExpiryTime: Number(process.env.REFRESH_TOKEN_EXPIRY_TIME) || 60 * 24 * 60 * 60

    },
    api: {
        fileServerHits: 0,
        port: Number(envOrThrow("PORT")),
        platform: envOrThrow("PLATFORM"),
        polkaKey: envOrThrow("POLKA_KEY")
    },
    db: {
        url: envOrThrow("DB_URL"),
        migrationConfig: migrationConfig,
    }
}