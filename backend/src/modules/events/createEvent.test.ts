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

const testDatabaseUrl = "file:./events.test.db";
const testSecret = "event-route-test-secret";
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
    dateTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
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

async function createAdminUser(): Promise<string> {
  return createUserWithToken("ADMIN", "admin.events@example.com");
}

async function createNormalUser(): Promise<string> {
  return createUserWithToken("USER", "user.events@example.com");
}

async function postEvent(body: object, token?: string) {
  const requestBuilder = request(app).post("/api/events");
  if (token) {
    requestBuilder.set("Authorization", `Bearer ${token}`);
  }
  return requestBuilder.send(body);
}

async function expectInvalidEvent(body: object): Promise<void> {
  const response = await postEvent(body, adminToken);
  expect(response.status).toBe(400);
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
  adminToken = await createAdminUser();
  userToken = await createNormalUser();
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/events", () => {
  it("allows an admin to create an event", async () => {
    const body = validEvent();
    const response = await postEvent(body, adminToken);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      code: body.code,
      name: body.name,
      category: body.category,
    });
  });

  it("returns 403 for a normal user", async () => {
    const response = await postEvent(validEvent(), userToken);

    expect(response.status).toBe(403);
  });

  it("returns 401 when no token is provided", async () => {
    const response = await postEvent(validEvent());

    expect(response.status).toBe(401);
  });

  it("returns 409 with a clear message for a duplicate event code", async () => {
    const body = validEvent();
    await prisma.event.create({
      data: { ...body, dateTime: new Date(body.dateTime) },
    });

    const response = await postEvent(body, adminToken);

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/code/i);
  });

  it("returns 400 when required fields are missing", async () => {
    await expectInvalidEvent({});
  });

  it("returns 400 for a negative ticket price", async () => {
    await expectInvalidEvent(validEvent({ ticketPrice: -1 }));
  });

  it("returns 400 for negative available seats", async () => {
    await expectInvalidEvent(validEvent({ seatsAvailable: -1 }));
  });

  it("returns 400 for an invalid category", async () => {
    await expectInvalidEvent(validEvent({ category: "FESTIVAL" }));
  });

  it("returns 400 for an invalid date", async () => {
    await expectInvalidEvent(validEvent({ dateTime: "not-a-date" }));
  });
});
