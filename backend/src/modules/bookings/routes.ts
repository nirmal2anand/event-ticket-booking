import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/validate";
import {
  createCancelBookingController,
  createBookingController,
  createListMyBookingsController,
} from "./controller";
import { PrismaBookingRepository } from "./repository";
import { createBookingSchema } from "./schemas";
import { BookingService } from "./service";

const bookingService = new BookingService(
  new PrismaBookingRepository(prisma),
);

export const eventBookingRoutes = Router();
eventBookingRoutes.post(
  "/:eventId/book",
  authenticate,
  validate(createBookingSchema),
  createBookingController(bookingService),
);

const router = Router();
router.get("/me", authenticate, createListMyBookingsController(bookingService));
router.post(
  "/:id/cancel",
  authenticate,
  createCancelBookingController(bookingService),
);

export default router;
