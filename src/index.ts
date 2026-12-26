import express, { type Express, type Request, type Response } from "express";
import { config } from "./config.js";
import { handlerReadiness } from "./api/readiness.js";
import { handlerMetrics, handlerReset } from "./api/metrics.js";
import { middlewareLogResponse, middlewareMetricsInc, errorHandler } from "./api/middleware.js";
import { handlerChirpsValidate } from "./api/validate.js";


const app: Express = express();

app.use("/app", middlewareMetricsInc, express.static("./src/app"));
app.use(middlewareLogResponse);
app.use(express.json());

app.get("/api/healthz", handlerReadiness);
app.post("/api/validate_chirp", handlerChirpsValidate);
app.get("/admin/metrics", handlerMetrics);
app.post("/admin/reset", handlerReset);

app.use(errorHandler);

app.listen(config.api.port, (error?: Error) => {
    if (error) {
        console.error(`Failed to start server on port ${config.api.port}: ${error.message}`);
        process.exit(1);
    }

    console.log(`Server is running at http://localhost:${config.api.port}`);
})