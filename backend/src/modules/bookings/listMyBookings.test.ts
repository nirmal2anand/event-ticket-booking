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

const testDatabaseUrl = "file:bookings-me.test.db";
const testSecret = "bookings-me-test-secret";
const fixedClock = new FixedClock(new Date("2035-02-01T12:00:00.000Z"));
process.env.DATABASE_URL = testDatabaseUrl;
process.env.JWT_SECRET = testSecret;

const prisma = new PrismaClient();
let app: Express;
let currentUser: { id: string; token: string };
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

async function createEvent(options: {
  code: string;
  name: string;
  venue: string;
  dateTime: string;
}) {
  return prisma.event.create({
    data: {
      ...options,
      category: "CONCERT",
      dateTime: new Date(options.dateTime),
      ticketPrice: 5000,
      seatsAvailable: 10,
    },
  });
}

async function createBooking(
  userId: string,
  eventId: string,
  bookedAt: string,
  status: "CONFIRMED" | "CANCELLED" = "CONFIRMED",
) {
  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets: 1,
      pricePerTicket: 5000,
      totalPrice: 5000,
      bookedAt: new Date(bookedAt),
      status,
      ...(status === "CANCELLED"
        ? { cancelledAt: new Date(bookedAt) }
        : {}),
    },
  });
}

function getMyBookings(token?: string) {
  const requestBuilder = request(app).get("/api/bookings/me");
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
  currentUser = await createUser(
    "Current User",
    "current.bookings.me@example.com",
  );
  otherUser = await createUser(
    "Other User",
    "other.bookings.me@example.com",
  );
});

afterEach(async () => {
  await clearTestData();
});

afterAll(async () => {
  jest.restoreAllMocks();
  await prisma.$disconnect();
});

describe("GET /api/bookings/me", () => {
  it("returns only the logged-in user's bookings, newest first", async () => {
    const olderEvent = await createEvent({
      code: "BOOK-001",
      name: "Older Event",
      venue: "Old Hall",
      dateTime: "2035-02-03T18:00:00.000Z",
    });
    const newerEvent = await createEvent({
      code: "BOOK-002",
      name: "Newer Event",
      venue: "New Hall",
      dateTime: "2035-02-04T18:00:00.000Z",
    });
    const otherEvent = await createEvent({
      code: "BOOK-003",
      name: "Other User Event",
      venue: "Other Hall",
      dateTime: "2035-02-05T18:00:00.000Z",
    });
    const olderBooking = await createBooking(
      currentUser.id,
      olderEvent.id,
      "2035-01-20T10:00:00.000Z",
    );
    const newerBooking = await createBooking(
      currentUser.id,
      newerEvent.id,
      "2035-01-25T10:00:00.000Z",
    );
    await createBooking(
      otherUser.id,
      otherEvent.id,
      "2035-01-30T10:00:00.000Z",
    );

    const response = await getMyBookings(currentUser.token);

    expect(response.status).toBe(200);
    expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([
      newerBooking.id,
      olderBooking.id,
    ]);
  });

  it("includes event summaries and computes canCancel from status and Clock", async () => {
    const upcomingEvent = await createEvent({
      code: "BOOK-UPCOMING",
      name: "Upcoming Event",
      venue: "Upcoming Hall",
      dateTime: "2035-02-02T18:00:00.000Z",
    });
    const startedEvent = await createEvent({
      code: "BOOK-STARTED",
      name: "Started Event",
      venue: "Started Hall",
      dateTime: "2035-02-01T11:00:00.000Z",
    });
    const nowEvent = await createEvent({
      code: "BOOK-NOW",
      name: "Event Starting Now",
      venue: "Now Hall",
      dateTime: "2035-02-01T12:00:00.000Z",
    });
    const cancelledEvent = await createEvent({
      code: "BOOK-CANCELLED",
      name: "Cancelled Booking Event",
      venue: "Cancelled Hall",
      dateTime: "2035-02-03T18:00:00.000Z",
    });

    const upcomingBooking = await createBooking(
      currentUser.id,
      upcomingEvent.id,
      "2035-01-20T10:00:00.000Z",
    );
    const startedBooking = await createBooking(
      currentUser.id,
      startedEvent.id,
      "2035-01-21T10:00:00.000Z",
    );
    const nowBooking = await createBooking(
      currentUser.id,
      nowEvent.id,
      "2035-01-22T10:00:00.000Z",
    );
    const cancelledBooking = await createBooking(
      currentUser.id,
      cancelledEvent.id,
      "2035-01-23T10:00:00.000Z",
      "CANCELLED",
    );

    const response = await getMyBookings(currentUser.token);

    expect(response.status).toBe(200);
    const bookings = new Map(
      response.body.map((booking: { id: string }) => [booking.id, booking]),
    );
    expect(bookings.get(upcomingBooking.id)).toMatchObject({
      event: {
        name: "Upcoming Event",
        venue: "Upcoming Hall",
        dateTime: upcomingEvent.dateTime.toISOString(),
      },
      canCancel: true,
    });
    expect(bookings.get(startedBooking.id)).toMatchObject({
      event: {
        name: "Started Event",
        venue: "Started Hall",
        dateTime: startedEvent.dateTime.toISOString(),
      },
      canCancel: false,
    });
    expect(bookings.get(nowBooking.id)).toMatchObject({ canCancel: false });
    expect(bookings.get(cancelledBooking.id)).toMatchObject({
      canCancel: false,
    });
  });

  it("returns 200 with an empty list when the user has no bookings", async () => {
    const response = await getMyBookings(currentUser.token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("requires a token", async () => {
    const response = await getMyBookings();

    expect(response.status).toBe(401);
  });
});
