import express, { type Express, type Request, type Response } from "express";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";

import { config } from "./config.js";
import { handlerReadiness } from "./api/readiness.js";
import { handlerMetrics, handlerReset } from "./api/metrics.js";
import { middlewareLogResponse, middlewareMetricsInc, errorHandler } from "./api/middleware.js";
import { handlerUsers, handlerLogin, handlerUsersUpdate } from "./api/users.js";
import { handlerChirps, handlerGetAllChirps, handlerGetChirp, handlerDeleteChirp } from "./api/chirps.js";
import { handlerRefreshToken, handlerRevokeRefreshToken } from "./api/tokens.js";
import { handlerPolkaWebhook } from "./api/webhooks.js";


const migrationClient = postgres(config.db.url, { max: 1 });
await migrate(drizzle(migrationClient), config.db.migrationConfig);
await migrationClient.end();

const app: Express = express();

app.use("/app", middlewareMetricsInc, express.static("./src/app"));
app.use(middlewareLogResponse);
app.use(express.json());

app.get("/api/healthz", handlerReadiness);
app.post("/api/users", handlerUsers);
app.put("/api/users", handlerUsersUpdate);

app.get("/admin/metrics", handlerMetrics);
app.get("/api/chirps", handlerGetAllChirps);
app.get("/api/chirps/:chirpId", handlerGetChirp);
app.post("/admin/reset", handlerReset);
app.post("/api/chirps", handlerChirps);
app.post("/api/login", handlerLogin);
app.post("/api/refresh", handlerRefreshToken);
app.post("/api/revoke", handlerRevokeRefreshToken);
app.post("/api/polka/webhooks", handlerPolkaWebhook)

app.delete("/api/chirps/:chirpId", handlerDeleteChirp);

app.use(errorHandler);

app.listen(config.api.port, (error?: Error) => {
    if (error) {
        console.error(`Failed to start server on port ${config.api.port}: ${error.message}`);
        process.exit(1);
    }

    console.log(`Server is running at http://localhost:${config.api.port}`);
})