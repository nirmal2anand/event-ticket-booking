import type { Booking, Prisma, PrismaClient } from "@prisma/client";

export type CreateBookingResult =
  | { kind: "created"; booking: Booking }
  | { kind: "event-not-found" }
  | { kind: "event-started" }
  | { kind: "insufficient-seats" };

export type CancelBookingResult =
  | { kind: "cancelled"; booking: Booking }
  | { kind: "booking-not-found" }
  | { kind: "not-owner" }
  | { kind: "event-started" }
  | { kind: "already-cancelled" };

export type BookingWithEvent = Prisma.BookingGetPayload<{
  include: {
    event: {
      select: {
        name: true;
        venue: true;
        dateTime: true;
      };
    };
  };
}>;

export class PrismaBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findForUser(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          select: {
            name: true,
            venue: true,
            dateTime: true,
          },
        },
      },
      orderBy: { bookedAt: "desc" },
    });
  }

  cancelBooking(
    bookingId: string,
    userId: string,
    now: Date,
  ): Promise<CancelBookingResult> {
    return this.prisma.$transaction(
      async (transaction): Promise<CancelBookingResult> => {
        const booking = await transaction.booking.findUnique({
          where: { id: bookingId },
          include: { event: { select: { dateTime: true } } },
        });

        if (!booking) {
          return { kind: "booking-not-found" };
        }

        if (booking.userId !== userId) {
          return { kind: "not-owner" };
        }

        if (booking.status !== "CONFIRMED") {
          return { kind: "already-cancelled" };
        }

        if (booking.event.dateTime <= now) {
          return { kind: "event-started" };
        }

        const statusUpdate = await transaction.booking.updateMany({
          where: {
            id: bookingId,
            userId,
            status: "CONFIRMED",
          },
          data: {
            status: "CANCELLED",
            cancelledAt: now,
          },
        });

        if (statusUpdate.count === 0) {
          return { kind: "already-cancelled" };
        }

        await transaction.event.update({
          where: { id: booking.eventId },
          data: { seatsAvailable: { increment: booking.tickets } },
        });

        const cancelledBooking = await transaction.booking.findUniqueOrThrow({
          where: { id: bookingId },
        });

        return { kind: "cancelled", booking: cancelledBooking };
      },
    );
  }

  createBooking(
    eventId: string,
    userId: string,
    tickets: number,
    now: Date,
  ): Promise<CreateBookingResult> {
    return this.prisma.$transaction(
      async (transaction): Promise<CreateBookingResult> => {
        const event = await transaction.event.findUnique({
          where: { id: eventId },
        });

        if (!event) {
          return { kind: "event-not-found" };
        }

        if (event.dateTime <= now) {
          return { kind: "event-started" };
        }

        const seatUpdate = await transaction.event.updateMany({
          where: {
            id: eventId,
            seatsAvailable: { gte: tickets },
          },
          data: {
            seatsAvailable: { decrement: tickets },
          },
        });

        if (seatUpdate.count === 0) {
          return { kind: "insufficient-seats" };
        }

        const booking = await transaction.booking.create({
          data: {
            userId,
            eventId,
            tickets,
            pricePerTicket: event.ticketPrice,
            totalPrice: event.ticketPrice * tickets,
            status: "CONFIRMED",
          },
        });

        return { kind: "created", booking };
      },
    );
  }
}
