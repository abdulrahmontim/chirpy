process.loadEnvFile()


type Config = {
    api: APIConfig;
}

type APIConfig = {
    fileServerHits: number;
    port: number;
};

function envOrThrow(key: string): string {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Environment variable ${key} is not set`)
    }
    return value;
}

export const config: Config = {
    api: {
        fileServerHits: 0,
        port: Number(envOrThrow("PORT"))
    }
}