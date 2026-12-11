import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "@jest/globals";
import { PrismaClient } from "@prisma/client";
import jwt = require("jsonwebtoken");
import type { Express } from "express";
import request from "supertest";

const testDatabaseUrl = "file:./events-booking.test.db";
const testSecret = "event-booking-test-secret";
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let user: { id: string; token: string };

async function createUserWithToken(
  email = "user.events.booking@example.com",
): Promise<{ id: string; token: string }> {
  const createdUser = await prisma.user.create({
    data: {
      name: "Booking Test User",
      email,
      passwordHash: "unused-test-hash",
      role: "USER",
    },
  });

  return {
    id: createdUser.id,
    token: jwt.sign({ role: "USER" }, testSecret, {
      subject: createdUser.id,
      expiresIn: "1h",
    }),
  };
}

async function createEvent(
  overrides: { ticketPrice?: number; seatsAvailable?: number } = {},
) {
  return prisma.event.create({
    data: {
      code: "EVT-001",
      name: "Future Concert",
      venue: "Central Hall",
      category: "CONCERT",
      dateTime: new Date("2035-02-02T18:00:00.000Z"),
      ticketPrice: overrides.ticketPrice ?? 7500,
      seatsAvailable: overrides.seatsAvailable ?? 10,
    },
  });
}

function bookEvent(id: string, body: object, token = user.token) {
  return request(app)
    .post(`/api/events/${id}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send(body);
}

async function expectInvalidTicketCount(body: object): Promise<void> {
  const event = await createEvent();

  const response = await bookEvent(event.id, body);

  expect(response.status).toBe(400);
  const updatedEvent = await prisma.event.findUniqueOrThrow({
    where: { id: event.id },
  });
  expect(updatedEvent.seatsAvailable).toBe(event.seatsAvailable);
}

async function clearTestData(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

beforeAll(async () => {
  await prisma.$connect();
  app = (await import("../../app")).default;
});

beforeEach(async () => {
  await clearTestData();
  user = await createUserWithToken();
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events/:id/book", () => {
  it("creates a booking and decreases the event's available seats", async () => {
    const event = await createEvent({ ticketPrice: 4200, seatsAvailable: 10 });

    const response = await bookEvent(event.id, { tickets: 2 });

    expect(response.status).toBe(201);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(8);

    const booking = await prisma.booking.findFirstOrThrow({
      where: { userId: user.id, eventId: event.id },
    });
    expect(booking).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      pricePerTicket: 4200,
      totalPrice: 8400,
      status: "CONFIRMED",
    });
    expect(booking.bookedAt).toBeInstanceOf(Date);
  });

  it("returns 400 for zero tickets and leaves seats unchanged", async () => {
    await expectInvalidTicketCount({ tickets: 0 });
  });

  it("returns 400 for negative tickets and leaves seats unchanged", async () => {
    await expectInvalidTicketCount({ tickets: -1 });
  });

  it("returns 400 for decimal tickets and leaves seats unchanged", async () => {
    await expectInvalidTicketCount({ tickets: 1.5 });
  });

  it("returns 400 for string tickets and leaves seats unchanged", async () => {
    await expectInvalidTicketCount({ tickets: "2" });
  });

  it("returns 400 when tickets is missing and leaves seats unchanged", async () => {
    await expectInvalidTicketCount({});
  });

  it("rejects booking more tickets than are available without changing seats", async () => {
    const event = await createEvent({ seatsAvailable: 2 });

    const response = await bookEvent(event.id, { tickets: 3 });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/seat|ticket|available/i);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(2);
  });

  it("allows booking exactly the remaining seats", async () => {
    const event = await createEvent({ seatsAvailable: 3 });

    const response = await bookEvent(event.id, { tickets: 3 });

    expect(response.status).toBe(201);
    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(0);
  });

  it("does not oversell when ten users book concurrently for five seats", async () => {
    const event = await createEvent({ seatsAvailable: 5 });
    const users = [user];
    for (let index = 1; index < 10; index += 1) {
      users.push(
        await createUserWithToken(
          `user.events.booking.${index}@example.com`,
        ),
      );
    }

    const responses = await Promise.all(
      users.map(({ token }) =>
        bookEvent(event.id, { tickets: 1 }, token),
      ),
    );

    const successfulBookings = responses.filter(
      (response) => response.status === 201,
    );
    const rejectedBookings = responses.filter(
      (response) => response.status !== 201,
    );
    expect(successfulBookings).toHaveLength(5);
    expect(rejectedBookings).toHaveLength(5);
    expect(rejectedBookings.every((response) => response.status === 409)).toBe(
      true,
    );

    const updatedEvent = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(updatedEvent.seatsAvailable).toBe(0);
    expect(updatedEvent.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(
      5,
    );
  });

  it("requires a login", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });

    expect(response.status).toBe(401);
  });
});
