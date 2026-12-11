import type { Booking } from "@prisma/client";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../errors/AppError";
import { SystemClock, type Clock } from "../../lib/clock";
import type { CreateBookingInput } from "./schemas";
import type {
  BookingWithEvent,
  PrismaBookingRepository,
} from "./repository";

export type BookingWithCanCancel = BookingWithEvent & {
  canCancel: boolean;
};

export class BookingService {
  constructor(
    private readonly repository: PrismaBookingRepository,
    private readonly clock: Clock = new SystemClock(),
  ) {}

  async book(
    eventId: string,
    userId: string,
    input: CreateBookingInput,
  ): Promise<Booking> {
    const result = await this.repository.createBooking(
      eventId,
      userId,
      input.tickets,
      this.clock.now(),
    );

    switch (result.kind) {
      case "created":
        return result.booking;
      case "event-not-found":
        throw new NotFoundError("Event not found.");
      case "event-started":
        throw new BadRequestError("Cannot book an event that has started.");
      case "insufficient-seats":
        throw new ConflictError("Not enough seats available.");
    }
  }

  async listForUser(userId: string): Promise<BookingWithCanCancel[]> {
    const now = this.clock.now();
    const bookings = await this.repository.findForUser(userId);

    return bookings.map((booking) => ({
      ...booking,
      canCancel:
        booking.status === "CONFIRMED" && booking.event.dateTime > now,
    }));
  }

  async cancel(bookingId: string, userId: string): Promise<Booking> {
    const result = await this.repository.cancelBooking(
      bookingId,
      userId,
      this.clock.now(),
    );

    switch (result.kind) {
      case "cancelled":
        return result.booking;
      case "booking-not-found":
        throw new NotFoundError("Booking not found.");
      case "not-owner":
        throw new ForbiddenError("You can only cancel your own bookings.");
      case "event-started":
        throw new BadRequestError(
          "Cannot cancel a booking after the event has started.",
        );
      case "already-cancelled":
        throw new ConflictError("Booking has already been cancelled.");
    }
  }
}
