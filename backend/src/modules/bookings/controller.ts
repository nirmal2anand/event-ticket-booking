import type { RequestHandler } from "express";
import { AppError } from "../../errors/AppError";
import { BookingService } from "./service";

export function createBookingController(
  bookingService: BookingService,
): RequestHandler {
  return async (request, response, next) => {
    const eventId = request.params.eventId;
    const userId = request.user?.id;

    if (typeof eventId !== "string") {
      next(
        new AppError("Invalid event id.", 400, "VALIDATION_ERROR", [
          { path: "eventId", message: "Expected a single event id." },
        ]),
      );
      return;
    }

    if (!userId) {
      next(new AppError("Authentication required.", 401, "UNAUTHORIZED"));
      return;
    }

    try {
      const booking = await bookingService.book(eventId, userId, request.body);
      response.status(201).json(booking);
    } catch (error) {
      next(error);
    }
  };
}

export function createListMyBookingsController(
  bookingService: BookingService,
): RequestHandler {
  return async (request, response, next) => {
    const userId = request.user?.id;
    if (!userId) {
      next(new AppError("Authentication required.", 401, "UNAUTHORIZED"));
      return;
    }

    try {
      const bookings = await bookingService.listForUser(userId);
      response.status(200).json(bookings);
    } catch (error) {
      next(error);
    }
  };
}

export function createCancelBookingController(
  bookingService: BookingService,
): RequestHandler {
  return async (request, response, next) => {
    const bookingId = request.params.id;
    const userId = request.user?.id;

    if (typeof bookingId !== "string") {
      next(
        new AppError("Invalid booking id.", 400, "VALIDATION_ERROR", [
          { path: "id", message: "Expected a single booking id." },
        ]),
      );
      return;
    }

    if (!userId) {
      next(new AppError("Authentication required.", 401, "UNAUTHORIZED"));
      return;
    }

    try {
      const booking = await bookingService.cancel(bookingId, userId);
      response.status(200).json(booking);
    } catch (error) {
      next(error);
    }
  };
}
