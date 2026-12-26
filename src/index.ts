import express, { type Express, type Request, type Response } from "express";
import { handlerReadiness } from "./api/readiness.js";
import { middlewareLogResponse } from "./api/middleware.js";

const app: Express = express();
const PORT = 8080;

app.use("/app", express.static("./src/app"));
app.use(middlewareLogResponse);

app.get("/healthz", handlerReadiness);

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
})
