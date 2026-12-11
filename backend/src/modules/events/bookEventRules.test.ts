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

const testDatabaseUrl = "file:./events-booking-rules.test.db";
const testSecret = "event-booking-rules-test-secret";
const fixedClock = new FixedClock(new Date("2035-02-01T12:00:00.000Z"));
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let user: { id: string; token: string };
let adminToken: string;

async function createUserWithToken(
  role: "ADMIN" | "USER",
  email: string,
): Promise<{ id: string; token: string }> {
  const createdUser = await prisma.user.create({
    data: {
      name: role === "ADMIN" ? "Booking Test Admin" : "Booking Test User",
      email,
      passwordHash: "unused-test-hash",
      role,
    },
  });

  return {
    id: createdUser.id,
    token: jwt.sign({ role }, testSecret, {
      subject: createdUser.id,
      expiresIn: "1h",
    }),
  };
}

async function createEvent(
  overrides: {
    dateTime?: string;
    seatsAvailable?: number;
    ticketPrice?: number;
  } = {},
) {
  return prisma.event.create({
    data: {
      code: "EVT-001",
      name: "Future Concert",
      venue: "Central Hall",
      category: "CONCERT",
      dateTime: new Date(
        overrides.dateTime ?? "2035-02-02T18:00:00.000Z",
      ),
      ticketPrice: overrides.ticketPrice ?? 7500,
      seatsAvailable: overrides.seatsAvailable ?? 10,
    },
  });
}

function bookEvent(eventId: string, token = user.token) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets: 2 });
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
  user = await createUserWithToken(
    "USER",
    "user.events.booking-rules@example.com",
  );
  const admin = await createUserWithToken(
    "ADMIN",
    "admin.events.booking-rules@example.com",
  );
  adminToken = admin.token;
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  jest.restoreAllMocks();
  await prisma.$disconnect();
});

describe("remaining POST /api/events/:id/book rules", () => {
  it("rejects a sold-out event without changing its seats", async () => {
    const event = await createEvent({ seatsAvailable: 0 });

    const response = await bookEvent(event.id);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/seat|ticket|available/i);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(0);
  });

  it("rejects an event whose date has passed using the fixed clock", async () => {
    const event = await createEvent({
      dateTime: "2035-02-01T11:59:59.999Z",
    });

    const response = await bookEvent(event.id);

    expect(response.status).toBe(400);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(event.seatsAvailable);
  });

  it("rejects an event starting exactly at the fixed current time", async () => {
    const event = await createEvent({
      dateTime: "2035-02-01T12:00:00.000Z",
    });

    const response = await bookEvent(event.id);

    expect(response.status).toBe(400);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(event.seatsAvailable);
  });

  it("returns 404 for an unknown event id", async () => {
    const response = await bookEvent(
      "00000000-0000-4000-8000-000000000000",
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });

  it("returns 401 when no token is provided", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });

    expect(response.status).toBe(401);
  });

  it("preserves the original booking price after an admin changes event price", async () => {
    const event = await createEvent({ ticketPrice: 4200 });
    const bookingResponse = await bookEvent(event.id);
    expect(bookingResponse.status).toBe(201);

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    const updateResponse = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        code: updatedEvent.code,
        name: updatedEvent.name,
        venue: updatedEvent.venue,
        category: updatedEvent.category,
        dateTime: updatedEvent.dateTime.toISOString(),
        ticketPrice: 9000,
        seatsAvailable: updatedEvent.seatsAvailable,
      });

    expect(updateResponse.status).toBe(200);
    const booking = await prisma.booking.findFirstOrThrow({
      where: { userId: user.id, eventId: event.id },
    });
    expect(booking.pricePerTicket).toBe(4200);
    expect(booking.totalPrice).toBe(8400);
  });
});
