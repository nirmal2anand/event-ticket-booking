import "dotenv/config";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/routes";
import bookingRoutes, { eventBookingRoutes } from "./modules/bookings/routes";
import eventRoutes from "./modules/events/routes";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN ?? false }));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/events", eventBookingRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/events", eventRoutes);
app.use(errorHandler);

export default app;
