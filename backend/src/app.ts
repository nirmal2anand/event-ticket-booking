import "dotenv/config";
import express from "express";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/routes";
import eventRoutes from "./modules/events/routes";

const app = express();

app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use(errorHandler);

export default app;
