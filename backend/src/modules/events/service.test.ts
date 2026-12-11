import { describe, expect, it } from "@jest/globals";
import { Prisma, type Event } from "@prisma/client";
import {
  ConflictError,
  NotFoundError,
} from "../../errors/AppError";
import { FixedClock } from "../../lib/clock";
import { EventService } from "./service";
import type { CreateEventInput } from "./schemas";
import type { EventRepository } from "./repository";

const event: Event = {
  id: "event-id",
  code: "EVT-001",
  name: "Test Event",
  venue: "Test Hall",
  category: "CONCERT",
  dateTime: new Date("2035-02-02T18:00:00.000Z"),
  ticketPrice: 5000,
  seatsAvailable: 10,
  createdAt: new Date("2035-01-01T00:00:00.000Z"),
  updatedAt: new Date("2035-01-01T00:00:00.000Z"),
};

const eventInput: CreateEventInput = {
  code: event.code,
  name: event.name,
  venue: event.venue,
  category: "CONCERT",
  dateTime: event.dateTime,
  ticketPrice: event.ticketPrice,
  seatsAvailable: event.seatsAvailable,
};

function createRepository(
  overrides: Partial<EventRepository> = {},
): EventRepository {
  return {
    findById: async () => event,
    findByCode: async () => null,
    createEvent: async () => event,
    updateEvent: async () => event,
    addSeats: async () => event,
    hasConfirmedBookings: async () => false,
    deleteEvent: async () => undefined,
    findUpcoming: async () => [event],
    searchEvents: async () => [event],
    ...overrides,
  };
}

function prismaError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Database constraint error", {
    code,
    clientVersion: "6.19.3",
  });
}

function createService(repository: EventRepository): EventService {
  return new EventService(
    repository,
    new FixedClock(new Date("2035-02-01T12:00:00.000Z")),
  );
}

describe("EventService repository error handling", () => {
  it("maps a create unique-constraint race to a conflict", async () => {
    const service = createService(
      createRepository({
        createEvent: async () => {
          throw prismaError("P2002");
        },
      }),
    );

    await expect(service.create(eventInput)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("rethrows non-unique create errors", async () => {
    const error = new Error("Database unavailable");
    const service = createService(
      createRepository({
        createEvent: async () => {
          throw error;
        },
      }),
    );

    await expect(service.create(eventInput)).rejects.toBe(error);
  });

  it("maps a unique-constraint race while updating to a conflict", async () => {
    const service = createService(
      createRepository({
        updateEvent: async () => {
          throw prismaError("P2002");
        },
      }),
    );

    await expect(service.update(event.id, eventInput)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it("maps an update of a concurrently removed event to not found", async () => {
    const service = createService(
      createRepository({
        updateEvent: async () => {
          throw prismaError("P2025");
        },
      }),
    );

    await expect(service.update(event.id, eventInput)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("rethrows unrelated update errors", async () => {
    const error = new Error("Database unavailable");
    const service = createService(
      createRepository({
        updateEvent: async () => {
          throw error;
        },
      }),
    );

    await expect(service.update(event.id, eventInput)).rejects.toBe(error);
  });

  it("returns not found when deleting an unknown event", async () => {
    const service = createService(
      createRepository({ findById: async () => null }),
    );

    await expect(service.delete(event.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("maps a concurrently removed event during deletion to not found", async () => {
    const service = createService(
      createRepository({
        deleteEvent: async () => {
          throw prismaError("P2025");
        },
      }),
    );

    await expect(service.delete(event.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("maps a foreign-key deletion conflict to a conflict", async () => {
    const service = createService(
      createRepository({
        deleteEvent: async () => {
          throw prismaError("P2003");
        },
      }),
    );

    await expect(service.delete(event.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("rethrows unrelated deletion errors", async () => {
    const error = new Error("Database unavailable");
    const service = createService(
      createRepository({
        deleteEvent: async () => {
          throw error;
        },
      }),
    );

    await expect(service.delete(event.id)).rejects.toBe(error);
  });

  it("rethrows unrelated add-seats errors", async () => {
    const error = new Error("Database unavailable");
    const service = createService(
      createRepository({
        addSeats: async () => {
          throw error;
        },
      }),
    );

    await expect(service.addSeats(event.id, { seats: 5 })).rejects.toBe(error);
  });
});
