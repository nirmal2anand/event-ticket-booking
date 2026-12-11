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
import type { Express } from "express";
import request from "supertest";

const testDatabaseUrl = "file:./test.db";
process.env.DATABASE_URL = testDatabaseUrl;

const prisma = new PrismaClient();
let app: Express;

const validRegistration = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "A-strong-password-123",
};

async function register(body: object) {
  return request(app).post("/api/auth/register").send(body);
}

beforeAll(async () => {
  await prisma.$connect();
  app = (await import("../../app")).default;
});

beforeEach(async () => {
  await prisma.user.deleteMany();
});

afterEach(async () => {
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/auth/register", () => {
  it("returns 201 with a public user and token", async () => {
    const response = await register(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: validRegistration.name,
      email: validRegistration.email,
      role: "USER",
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.token).not.toBe("");
  });

  it("returns 409 when the email is already registered", async () => {
    await register(validRegistration);

    const response = await register({
      ...validRegistration,
      email: "ADA@EXAMPLE.COM",
    });

    expect(response.status).toBe(409);
  });

  it("returns 400 for an invalid email", async () => {
    const response = await register({
      ...validRegistration,
      email: "not-an-email",
    });

    expect(response.status).toBe(400);
  });

  it("returns 400 for a short password", async () => {
    const response = await register({
      ...validRegistration,
      password: "short",
    });

    expect(response.status).toBe(400);
  });

  it("returns 400 when required fields are missing", async () => {
    const response = await register({
      name: validRegistration.name,
      email: validRegistration.email,
    });

    expect(response.status).toBe(400);
  });

  it("stores email in lowercase", async () => {
    const response = await register({
      ...validRegistration,
      email: "Ada.Lovelace@Example.COM",
    });

    expect(response.status).toBe(201);
    const storedUser = await prisma.user.findUnique({
      where: { email: "ada.lovelace@example.com" },
    });
    expect(storedUser?.email).toBe("ada.lovelace@example.com");
  });
});
