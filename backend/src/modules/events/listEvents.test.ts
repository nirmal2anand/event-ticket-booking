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

const testDatabaseUrl = "file:./events-list.test.db";
const testSecret = "event-list-test-secret";
const fixedClock = new FixedClock(new Date("2035-02-01T12:00:00.000Z"));
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let userToken: string;

async function createEvent(code: string, dateTime: Date): Promise<void> {
  await prisma.event.create({
    data: {
      code,
      name: `Event ${code}`,
      venue: "Test Venue",
      category: "CONCERT",
      dateTime,
      ticketPrice: 5000,
      seatsAvailable: 50,
    },
  });
}

async function getEvents(token?: string) {
  const requestBuilder = request(app).get("/api/events");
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
  const user = await prisma.user.create({
    data: {
      name: "Events List User",
      email: "events.list@example.com",
      passwordHash: "unused-test-hash",
      role: "USER",
    },
  });
  userToken = jwt.sign({ role: "USER" }, testSecret, {
    subject: user.id,
    expiresIn: "1h",
  });
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  jest.restoreAllMocks();
  await prisma.$disconnect();
});

describe("GET /api/events", () => {
  it("excludes events that have already started", async () => {
    await createEvent("PAST", new Date("2035-02-01T11:59:59.000Z"));
    await createEvent("UPCOMING", new Date("2035-02-01T12:00:01.000Z"));

    const response = await getEvents(userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual([
      "UPCOMING",
    ]);
  });

  it("returns events sorted by date in ascending order", async () => {
    await createEvent("LATER", new Date("2035-02-03T12:00:00.000Z"));
    await createEvent("EARLIER", new Date("2035-02-02T12:00:00.000Z"));
    await createEvent("LATEST", new Date("2035-02-04T12:00:00.000Z"));

    const response = await getEvents(userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual([
      "EARLIER",
      "LATER",
      "LATEST",
    ]);
  });

  it("returns an empty array when there are no upcoming events", async () => {
    const response = await getEvents(userToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("returns 401 when no token is provided", async () => {
    const response = await getEvents();

    expect(response.status).toBe(401);
  });
});
