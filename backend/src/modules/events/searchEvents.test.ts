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

const testDatabaseUrl = "file:./events-search.test.db";
const testSecret = "event-search-test-secret";
const fixedClock = new FixedClock(new Date("2035-02-01T12:00:00.000Z"));
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let userToken: string;

const eventFixtures = [
  {
    code: "CON-001",
    name: "Neon Symphony",
    venue: "Grand Hall",
    category: "CONCERT",
    dateTime: "2035-02-02T18:00:00.000Z",
    ticketPrice: 4000,
    seatsAvailable: 100,
  },
  {
    code: "CON-002",
    name: "Jazz Festival",
    venue: "Riverside Park",
    category: "CONCERT",
    dateTime: "2035-02-05T18:00:00.000Z",
    ticketPrice: 8000,
    seatsAvailable: 150,
  },
  {
    code: "CONF-001",
    name: "Tech Futures Summit",
    venue: "Grand Hall",
    category: "CONFERENCE",
    dateTime: "2035-02-10T09:00:00.000Z",
    ticketPrice: 12000,
    seatsAvailable: 200,
  },
  {
    code: "THEATRE-001",
    name: "A Midsummer Night's Dream",
    venue: "Old Town Theatre",
    category: "THEATRE",
    dateTime: "2035-03-01T19:00:00.000Z",
    ticketPrice: 6500,
    seatsAvailable: 80,
  },
  {
    code: "SPORTS-PAST",
    name: "City Derby",
    venue: "National Arena",
    category: "SPORTS",
    dateTime: "2035-01-31T18:00:00.000Z",
    ticketPrice: 7000,
    seatsAvailable: 0,
  },
] as const;

async function searchEvents(
  query: Record<string, string | number> = {},
  token?: string,
) {
  const requestBuilder = request(app).get("/api/events/search").query(query);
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
      name: "Events Search User",
      email: "events.search@example.com",
      passwordHash: "unused-test-hash",
      role: "USER",
    },
  });
  userToken = jwt.sign({ role: "USER" }, testSecret, {
    subject: user.id,
    expiresIn: "1h",
  });

  for (const event of eventFixtures) {
    await prisma.event.create({
      data: { ...event, dateTime: new Date(event.dateTime) },
    });
  }
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  jest.restoreAllMocks();
  await prisma.$disconnect();
});

describe("GET /api/events/search", () => {
  it("filters by a case-insensitive partial name", async () => {
    const response = await searchEvents({ name: "sYmPh" }, userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual([
      "CON-001",
    ]);
  });

  it("filters by a case-insensitive partial venue", async () => {
    const response = await searchEvents({ venue: "gRaNd" }, userToken);
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toHaveLength(2);
    expect(codes).toEqual(expect.arrayContaining(["CON-001", "CONF-001"]));
  });

  it("filters by category", async () => {
    const response = await searchEvents({ category: "CONCERT" }, userToken);
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toHaveLength(2);
    expect(codes).toEqual(expect.arrayContaining(["CON-001", "CON-002"]));
  });

  it("filters by dateFrom", async () => {
    const response = await searchEvents(
      { dateFrom: "2035-02-05T00:00:00.000Z" },
      userToken,
    );
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toEqual(
      expect.arrayContaining(["CON-002", "CONF-001", "THEATRE-001"]),
    );
    expect(codes).not.toContain("CON-001");
  });

  it("filters by dateTo", async () => {
    const response = await searchEvents(
      { dateTo: "2035-02-06T00:00:00.000Z" },
      userToken,
    );
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toEqual(expect.arrayContaining(["CON-001", "CON-002"]));
    expect(codes).not.toContain("CONF-001");
  });

  it("filters by minimum price", async () => {
    const response = await searchEvents({ minPrice: 6500 }, userToken);
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toEqual(
      expect.arrayContaining(["CON-002", "CONF-001", "THEATRE-001"]),
    );
    expect(codes).not.toContain("CON-001");
  });

  it("filters by maximum price", async () => {
    const response = await searchEvents({ maxPrice: 6500 }, userToken);
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).toHaveLength(2);
    expect(codes).toEqual(expect.arrayContaining(["CON-001", "THEATRE-001"]));
  });

  it("combines filters with AND", async () => {
    const response = await searchEvents(
      {
        name: "FUT",
        venue: "grand",
        category: "CONFERENCE",
        dateFrom: "2035-02-03T00:00:00.000Z",
        dateTo: "2035-02-12T00:00:00.000Z",
        minPrice: 10000,
        maxPrice: 13000,
      },
      userToken,
    );

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual([
      "CONF-001",
    ]);
  });

  it("returns an empty array when nothing matches", async () => {
    const response = await searchEvents({ name: "no-such-event" }, userToken);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("returns 400 when dateFrom is after dateTo", async () => {
    const response = await searchEvents(
      {
        dateFrom: "2035-03-01T00:00:00.000Z",
        dateTo: "2035-02-01T00:00:00.000Z",
      },
      userToken,
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when minimum price exceeds maximum price", async () => {
    const response = await searchEvents(
      { minPrice: 10000, maxPrice: 5000 },
      userToken,
    );

    expect(response.status).toBe(400);
  });

  it("excludes past events", async () => {
    const response = await searchEvents({}, userToken);
    expect(response.status).toBe(200);
    const codes = response.body.map((event: { code: string }) => event.code);
    expect(codes).not.toContain("SPORTS-PAST");
  });

  it("handles /search as the search route, not an event id", async () => {
    const response = await searchEvents({ category: "CONCERT" }, userToken);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { code: string }) => event.code)).toEqual(
      expect.arrayContaining(["CON-001", "CON-002"]),
    );
  });

  it("requires a token", async () => {
    const response = await searchEvents({ category: "CONCERT" });

    expect(response.status).toBe(401);
  });
});
