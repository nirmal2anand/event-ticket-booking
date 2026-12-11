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

const testDatabaseUrl = "file:./events-update.test.db";
const testSecret = "event-update-test-secret";
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let adminToken: string;
let userToken: string;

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
): Promise<string> {
  const user = await prisma.user.create({
    data: {
      name: role === "ADMIN" ? "Test Admin" : "Test User",
      email,
      passwordHash: "unused-test-hash",
      role,
    },
  });

  return jwt.sign({ role }, testSecret, {
    subject: user.id,
    expiresIn: "1h",
  });
}

async function createEvent(overrides: Partial<EventInput> = {}) {
  const event = validEvent(overrides);
  return prisma.event.create({
    data: { ...event, dateTime: new Date(event.dateTime) },
  });
}

function putEvent(id: string, body: object, token?: string) {
  const requestBuilder = request(app).put(`/api/events/${id}`);
  if (token) {
    requestBuilder.set("Authorization", `Bearer ${token}`);
  }
  return requestBuilder.send(body);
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
  adminToken = await createUserWithToken(
    "ADMIN",
    "admin.events.update@example.com",
  );
  userToken = await createUserWithToken(
    "USER",
    "user.events.update@example.com",
  );
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("PUT /api/events/:id", () => {
  it("allows an admin to update an event and returns the updated fields", async () => {
    const event = await createEvent();
    const body = validEvent({
      code: "EVT-UPDATED",
      name: "Updated Concert",
      venue: "New Hall",
      category: "THEATRE",
      dateTime: "2035-03-02T18:00:00.000Z",
      ticketPrice: 8200,
      seatsAvailable: 75,
    });

    const response = await putEvent(event.id, body, adminToken);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject(body);
  });

  it("allows an event to keep its own code", async () => {
    const event = await createEvent();

    const response = await putEvent(
      event.id,
      validEvent({ code: "EVT-001", name: "Renamed Event" }),
      adminToken,
    );

    expect(response.status).toBe(200);
    expect(response.body.code).toBe("EVT-001");
  });

  it("returns 409 when changed to another event's code", async () => {
    const event = await createEvent();
    await createEvent({ code: "EVT-002", name: "Another Event" });

    const response = await putEvent(
      event.id,
      validEvent({ code: "EVT-002" }),
      adminToken,
    );

    expect(response.status).toBe(409);
  });

  it("returns 403 for a normal user", async () => {
    const event = await createEvent();

    const response = await putEvent(
      event.id,
      validEvent(),
      userToken,
    );

    expect(response.status).toBe(403);
  });

  it("returns 401 when no token is provided", async () => {
    const event = await createEvent();

    const response = await putEvent(event.id, validEvent());

    expect(response.status).toBe(401);
  });

  it("returns a structured 404 for an unknown event id", async () => {
    const response = await putEvent(
      "00000000-0000-4000-8000-000000000000",
      validEvent(),
      adminToken,
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });

  it("returns 400 for invalid input", async () => {
    const event = await createEvent();

    const response = await putEvent(
      event.id,
      validEvent({ category: "FESTIVAL" }),
      adminToken,
    );

    expect(response.status).toBe(400);
  });

  it("does not allow seatsAvailable to be negative", async () => {
    const event = await createEvent();

    const response = await putEvent(
      event.id,
      validEvent({ seatsAvailable: -1 }),
      adminToken,
    );

    expect(response.status).toBe(400);
  });
});
