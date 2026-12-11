import { Prisma, type Event, type PrismaClient } from "@prisma/client";
import type { SearchEventsInput } from "./schemas";

function buildEventSearchWhere(
  filters: SearchEventsInput,
  after: Date,
): Prisma.EventWhereInput {
  return {
    dateTime: {
      gt: after,
      ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
      ...(filters.dateTo ? { lte: filters.dateTo } : {}),
    },
    ...(filters.name ? { name: { contains: filters.name } } : {}),
    ...(filters.venue ? { venue: { contains: filters.venue } } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
      ? {
          ticketPrice: {
            ...(filters.minPrice !== undefined
              ? { gte: filters.minPrice }
              : {}),
            ...(filters.maxPrice !== undefined
              ? { lte: filters.maxPrice }
              : {}),
          },
        }
      : {}),
  };
}

export type NewEvent = Pick<
  Event,
  | "code"
  | "name"
  | "venue"
  | "category"
  | "dateTime"
  | "ticketPrice"
  | "seatsAvailable"
>;

export interface EventRepository {
  findById(id: string): Promise<Event | null>;
  findByCode(code: string): Promise<Event | null>;
  createEvent(data: NewEvent): Promise<Event>;
  updateEvent(id: string, data: NewEvent): Promise<Event>;
  addSeats(id: string, seats: number): Promise<Event>;
  hasConfirmedBookings(id: string): Promise<boolean>;
  deleteEvent(id: string): Promise<void>;
  findUpcoming(after: Date): Promise<Event[]>;
  searchEvents(filters: SearchEventsInput, after: Date): Promise<Event[]>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  findByCode(code: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { code } });
  }

  createEvent(data: NewEvent): Promise<Event> {
    return this.prisma.event.create({ data });
  }

  updateEvent(id: string, data: NewEvent): Promise<Event> {
    return this.prisma.event.update({ where: { id }, data });
  }

  addSeats(id: string, seats: number): Promise<Event> {
    return this.prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } },
    });
  }

  async hasConfirmedBookings(id: string): Promise<boolean> {
    const count = await this.prisma.booking.count({
      where: { eventId: id, status: "CONFIRMED" },
    });
    return count > 0;
  }

  async deleteEvent(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }

  findUpcoming(after: Date): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: { dateTime: { gt: after } },
      orderBy: { dateTime: "asc" },
    });
  }

  searchEvents(filters: SearchEventsInput, after: Date): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: buildEventSearchWhere(filters, after),
      orderBy: { dateTime: "asc" },
    });
  }
}
