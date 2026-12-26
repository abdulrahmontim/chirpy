import express, { type Express, type Request, type Response } from "express";
import { handlerReadiness } from "./api/readiness.js";
import { handlerMetrics, handlerReset } from "./api/metrics.js";
import { middlewareLogResponse, middlewareMetricsInc, errorHandler } from "./api/middleware.js";
import { handlerChirpsValidate } from "./api/validate.js";


const app: Express = express();
const PORT = 8080;

app.use("/app", middlewareMetricsInc, express.static("./src/app"));
app.use(middlewareLogResponse);
app.use(express.json());

app.get("/api/healthz", handlerReadiness);
app.post("/api/validate_chirp", handlerChirpsValidate);
app.get("/admin/metrics", handlerMetrics);
app.post("/admin/reset", handlerReset);

app.use(errorHandler);

app.listen(PORT, (error?: Error) => {
    if (error) {
        console.error(`Failed to start server on port ${PORT}: ${error.message}`);
        process.exit(1);
    }

    console.log(`Server is running at http://localhost:${PORT}`);
})