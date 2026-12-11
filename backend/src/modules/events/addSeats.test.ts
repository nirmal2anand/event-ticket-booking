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

const testDatabaseUrl = "file:./events-add-seats.test.db";
const testSecret = "event-add-seats-test-secret";
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let adminToken: string;
let userToken: string;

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

async function createEvent() {
  return prisma.event.create({
    data: {
      code: "EVT-001",
      name: "Future Concert",
      venue: "Central Hall",
      category: "CONCERT",
      dateTime: new Date("2035-02-02T18:00:00.000Z"),
      ticketPrice: 7500,
      seatsAvailable: 100,
    },
  });
}

function addSeats(id: string, body: object, token?: string) {
  const requestBuilder = request(app)
    .post(`/api/events/${id}/add-seats`)
    .send(body);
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
  adminToken = await createUserWithToken(
    "ADMIN",
    "admin.events.add-seats@example.com",
  );
  userToken = await createUserWithToken(
    "USER",
    "user.events.add-seats@example.com",
  );
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events/:id/add-seats", () => {
  it("allows an admin to increase the available seats", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: 50 }, adminToken);

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(150);
  });

  it("returns 400 when seats is zero", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: 0 }, adminToken);

    expect(response.status).toBe(400);
  });

  it("returns 400 when seats is negative", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: -5 }, adminToken);

    expect(response.status).toBe(400);
  });

  it("returns 400 when seats is a decimal", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: 2.5 }, adminToken);

    expect(response.status).toBe(400);
  });

  it("returns 400 when seats is a string", async () => {
    const event = await createEvent();

    const response = await addSeats(
      event.id,
      { seats: "50" },
      adminToken,
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when seats is missing", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, {}, adminToken);

    expect(response.status).toBe(400);
  });

  it("returns 403 for a normal user", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: 50 }, userToken);

    expect(response.status).toBe(403);
  });

  it("returns 401 when no token is provided", async () => {
    const event = await createEvent();

    const response = await addSeats(event.id, { seats: 50 });

    expect(response.status).toBe(401);
  });

  it("returns a structured 404 for an unknown event", async () => {
    const response = await addSeats(
      "00000000-0000-4000-8000-000000000000",
      { seats: 50 },
      adminToken,
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });
});
