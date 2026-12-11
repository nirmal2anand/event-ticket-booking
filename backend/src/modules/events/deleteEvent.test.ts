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

const testDatabaseUrl = "file:./events-delete.test.db";
const testSecret = "event-delete-test-secret";
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let admin: { id: string; token: string };
let user: { id: string; token: string };

interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

function validEvent(overrides: Partial<EventInput> = {}): EventInput {
  return {
    code: "EVT-001",
    name: "Future Concert",
    venue: "Central Hall",
    category: "CONCERT",
    dateTime: "2035-02-02T18:00:00.000Z",
    ticketPrice: 7500,
    seatsAvailable: 100,
    ...overrides,
  };
}

async function createUserWithToken(
  role: "ADMIN" | "USER",
  email: string,
): Promise<{ id: string; token: string }> {
  const createdUser = await prisma.user.create({
    data: {
      name: role === "ADMIN" ? "Test Admin" : "Test User",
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

async function createEvent(overrides: Partial<EventInput> = {}) {
  const event = validEvent(overrides);
  return prisma.event.create({
    data: { ...event, dateTime: new Date(event.dateTime) },
  });
}

function deleteEvent(id: string, token?: string) {
  const requestBuilder = request(app).delete(`/api/events/${id}`);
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
  await prisma.$connect();
  app = (await import("../../app")).default;
});

beforeEach(async () => {
  await clearTestData();
  admin = await createUserWithToken(
    "ADMIN",
    "admin.events.delete@example.com",
  );
  user = await createUserWithToken("USER", "user.events.delete@example.com");
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("DELETE /api/events/:id", () => {
  it("allows an admin to delete an event and returns 204", async () => {
    const event = await createEvent();

    const response = await deleteEvent(event.id, admin.token);

    expect(response.status).toBe(204);
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
  });

  it("returns 403 for a normal user", async () => {
    const event = await createEvent();

    const response = await deleteEvent(event.id, user.token);

    expect(response.status).toBe(403);
  });

  it("returns 401 when no token is provided", async () => {
    const event = await createEvent();

    const response = await deleteEvent(event.id);

    expect(response.status).toBe(401);
  });

  it("returns a structured 404 for an unknown event id", async () => {
    const response = await deleteEvent(
      "00000000-0000-4000-8000-000000000000",
      admin.token,
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });

  it("does not delete an event with confirmed bookings and returns 409", async () => {
    const event = await createEvent();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        pricePerTicket: event.ticketPrice,
        totalPrice: event.ticketPrice * 2,
        status: "CONFIRMED",
      },
    });

    const response = await deleteEvent(event.id, admin.token);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/booking/i);
    expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
  });
});
