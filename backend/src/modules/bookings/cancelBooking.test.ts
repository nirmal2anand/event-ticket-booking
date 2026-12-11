import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { PrismaClient } from "@prisma/client";
import jwt = require("jsonwebtoken");
import type { Express } from "express";
import request from "supertest";
import { FixedClock, SystemClock } from "../../lib/clock";

const testDatabaseUrl = "file:booking-cancel.test.db";
const testSecret = "booking-cancel-test-secret";
const fixedClock = new FixedClock(new Date("2035-02-01T12:00:00.000Z"));
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let owner: { id: string; token: string };
let otherUser: { id: string; token: string };

async function createUser(
  name: string,
  email: string,
): Promise<{ id: string; token: string }> {
  const user = await prisma.user.create({
    data: { name, email, passwordHash: "unused-test-hash", role: "USER" },
  });

  return {
    id: user.id,
    token: jwt.sign({ role: "USER" }, testSecret, {
      subject: user.id,
      expiresIn: "1h",
    }),
  };
}

async function createEvent(
  dateTime = "2035-02-02T18:00:00.000Z",
) {
  return prisma.event.create({
    data: {
      code: "CANCEL-001",
      name: "Future Concert",
      venue: "Central Hall",
      category: "CONCERT",
      dateTime: new Date(dateTime),
      ticketPrice: 4200,
      seatsAvailable: 3,
    },
  });
}

async function createBooking(userId: string, eventId: string) {
  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets: 2,
      pricePerTicket: 4200,
      totalPrice: 8400,
      status: "CONFIRMED",
    },
  });
}

function cancelBooking(id: string, token?: string) {
  const requestBuilder = request(app).post(`/api/bookings/${id}/cancel`);
  if (token) {
    requestBuilder.set("Authorization", `Bearer ${token}`);
  }
  return requestBuilder;
}

async function clearTestData(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

beforeAll(async () => {
  jest
    .spyOn(SystemClock.prototype, "now")
    .mockImplementation(() => fixedClock.now());
  await prisma.$connect();
  app = (await import("../../app")).default;
});

beforeEach(async () => {
  await clearTestData();
  owner = await createUser("Booking Owner", "owner.booking.cancel@example.com");
  otherUser = await createUser(
    "Other User",
    "other.booking.cancel@example.com",
  );
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  jest.restoreAllMocks();
  await prisma.$disconnect();
});

describe("POST /api/bookings/:id/cancel", () => {
  it("allows the owner to cancel and returns tickets to the event", async () => {
    const event = await createEvent();
    const booking = await createBooking(owner.id, event.id);

    const response = await cancelBooking(booking.id, owner.token);

    expect(response.status).toBe(200);
    const updatedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(updatedBooking.status).toBe("CANCELLED");
    expect(updatedBooking.cancelledAt).toBeInstanceOf(Date);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(5);
  });

  it("returns 403 for a different user without changing booking or seats", async () => {
    const event = await createEvent();
    const booking = await createBooking(owner.id, event.id);

    const response = await cancelBooking(booking.id, otherUser.token);

    expect(response.status).toBe(403);
    const unchangedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(unchangedBooking.status).toBe("CONFIRMED");
    expect(unchangedBooking.cancelledAt).toBeNull();
    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.seatsAvailable).toBe(3);
  });

  it("returns a structured 404 for an unknown booking id", async () => {
    const response = await cancelBooking(
      "00000000-0000-4000-8000-000000000000",
      owner.token,
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });

  it("requires a token", async () => {
    const event = await createEvent();
    const booking = await createBooking(owner.id, event.id);

    const response = await cancelBooking(booking.id);

    expect(response.status).toBe(401);
  });

  it("rejects cancellation after the event starts without changing seats", async () => {
    const event = await createEvent("2035-02-01T11:59:59.999Z");
    const booking = await createBooking(owner.id, event.id);

    const response = await cancelBooking(booking.id, owner.token);

    expect(response.status).toBe(400);
    const unchangedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(unchangedBooking.status).toBe("CONFIRMED");
    expect(unchangedBooking.cancelledAt).toBeNull();
    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.seatsAvailable).toBe(3);
  });

  it("rejects cancellation exactly when the event starts without changing seats", async () => {
    const event = await createEvent("2035-02-01T12:00:00.000Z");
    const booking = await createBooking(owner.id, event.id);

    const response = await cancelBooking(booking.id, owner.token);

    expect(response.status).toBe(400);
    const unchangedBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(unchangedBooking.status).toBe("CONFIRMED");
    expect(unchangedBooking.cancelledAt).toBeNull();
    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.seatsAvailable).toBe(3);
  });

  it("returns 409 when an already-cancelled booking is cancelled again", async () => {
    const event = await createEvent();
    const booking = await createBooking(owner.id, event.id);

    const firstResponse = await cancelBooking(booking.id, owner.token);
    expect(firstResponse.status).toBe(200);
    const secondResponse = await cancelBooking(booking.id, owner.token);

    expect(secondResponse.status).toBe(409);
    const unchangedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchangedEvent.seatsAvailable).toBe(5);
  });
});
