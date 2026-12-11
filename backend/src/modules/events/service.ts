import { Prisma, type Event } from "@prisma/client";
import {
  ConflictError,
  NotFoundError,
} from "../../errors/AppError";
import { SystemClock, type Clock } from "../../lib/clock";
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from "./schemas";
import type { EventRepository } from "./repository";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function isRecordNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

function isForeignKeyConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  );
}

export class EventService {
  constructor(
    private readonly repository: EventRepository,
    private readonly clock: Clock = new SystemClock(),
  ) {}

  async create(input: CreateEventInput): Promise<Event> {
    if (await this.repository.findByCode(input.code)) {
      throw new ConflictError("An event with this code already exists.");
    }

    try {
      return await this.repository.createEvent(input);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictError("An event with this code already exists.");
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    const existingEvent = await this.repository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError("Event not found.");
    }

    if (
      input.code !== existingEvent.code &&
      (await this.repository.findByCode(input.code))
    ) {
      throw new ConflictError("An event with this code already exists.");
    }

    try {
      return await this.repository.updateEvent(id, input);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictError("An event with this code already exists.");
      }
      if (isRecordNotFoundError(error)) {
        throw new NotFoundError("Event not found.");
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    if (!(await this.repository.findById(id))) {
      throw new NotFoundError("Event not found.");
    }

    if (await this.repository.hasConfirmedBookings(id)) {
      throw new ConflictError(
        "Cannot delete an event with confirmed bookings.",
      );
    }

    try {
      await this.repository.deleteEvent(id);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new NotFoundError("Event not found.");
      }
      if (isForeignKeyConstraintError(error)) {
        throw new ConflictError("Cannot delete an event that has bookings.");
      }
      throw error;
    }
  }

  async addSeats(id: string, input: AddSeatsInput): Promise<Event> {
    try {
      return await this.repository.addSeats(id, input.seats);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw new NotFoundError("Event not found.");
      }
      throw error;
    }
  }

  listUpcoming(): Promise<Event[]> {
    return this.repository.findUpcoming(this.clock.now());
  }

  search(filters: SearchEventsInput): Promise<Event[]> {
    return this.repository.searchEvents(filters, this.clock.now());
  }
}
