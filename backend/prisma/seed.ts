import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const events = [
  {
    code: "CON-001",
    name: "Northern Lights Live",
    venue: "Aurora Hall",
    category: "CONCERT",
    daysFromNow: 14,
    hourUtc: 19,
    ticketPrice: 8500,
    seatsAvailable: 120,
  },
  {
    code: "CON-002",
    name: "Jazz Under the Stars",
    venue: "Riverside Amphitheatre",
    category: "CONCERT",
    daysFromNow: 28,
    hourUtc: 20,
    ticketPrice: 6500,
    seatsAvailable: 0,
  },
  {
    code: "CONF-001",
    name: "Future Tech Summit",
    venue: "Grand Convention Centre",
    category: "CONFERENCE",
    daysFromNow: 21,
    hourUtc: 9,
    ticketPrice: 12500,
    seatsAvailable: 300,
  },
  {
    code: "CONF-002",
    name: "Design Futures Forum",
    venue: "Innovation Campus",
    category: "CONFERENCE",
    daysFromNow: 42,
    hourUtc: 10,
    ticketPrice: 9000,
    seatsAvailable: 0,
  },
  {
    code: "SPORT-001",
    name: "City Marathon",
    venue: "Central Park",
    category: "SPORTS",
    daysFromNow: 10,
    hourUtc: 7,
    ticketPrice: 4000,
    seatsAvailable: 500,
  },
  {
    code: "SPORT-002",
    name: "Champions Cup Final",
    venue: "National Stadium",
    category: "SPORTS",
    daysFromNow: 35,
    hourUtc: 18,
    ticketPrice: 15000,
    seatsAvailable: 250,
  },
  {
    code: "THEATRE-001",
    name: "Hamlet Reimagined",
    venue: "The Old Playhouse",
    category: "THEATRE",
    daysFromNow: 7,
    hourUtc: 19,
    ticketPrice: 5000,
    seatsAvailable: 80,
  },
  {
    code: "THEATRE-002",
    name: "The Musical Odyssey",
    venue: "Royal Theatre",
    category: "THEATRE",
    daysFromNow: 56,
    hourUtc: 19,
    ticketPrice: 7200,
    seatsAvailable: 160,
  },
  {
    code: "CONF-003",
    name: "Open Source Exchange",
    venue: "Harbour Conference Hall",
    category: "CONFERENCE",
    daysFromNow: 63,
    hourUtc: 9,
    ticketPrice: 5500,
    seatsAvailable: 220,
  },
  {
    code: "SPORT-003",
    name: "Winter Classic",
    venue: "Ice Arena",
    category: "SPORTS",
    daysFromNow: 90,
    hourUtc: 17,
    ticketPrice: 11000,
    seatsAvailable: 400,
  },
] as const;

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set when running the seed.`);
  }
  return value;
}

function upcomingDate(daysFromNow: number, hourUtc: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysFromNow);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

async function seed(): Promise<void> {
  const adminPasswordHash = await hash(
    requiredEnvironmentVariable("SEED_ADMIN_PASSWORD"),
    12,
  );
  const userPasswordHash = await hash(
    requiredEnvironmentVariable("SEED_USER_PASSWORD"),
    12,
  );

  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {
      name: "Event Admin",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
    create: {
      name: "Event Admin",
      email: "admin@example.com",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {
      name: "Sample User",
      passwordHash: userPasswordHash,
      role: "USER",
    },
    create: {
      name: "Sample User",
      email: "user@example.com",
      passwordHash: userPasswordHash,
      role: "USER",
    },
  });

  for (const event of events) {
    const { daysFromNow, hourUtc, ...eventData } = event;
    await prisma.event.upsert({
      where: { code: event.code },
      update: {},
      create: {
        ...eventData,
        dateTime: upcomingDate(daysFromNow, hourUtc),
      },
    });
  }

  console.log(
    `Seed complete: 2 users and ${events.length} events, including 2 sold out.`,
  );
}

void seed()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
