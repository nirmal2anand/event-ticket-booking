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
import bcrypt = require("bcrypt");
import jwt = require("jsonwebtoken");
import type { Express } from "express";
import request from "supertest";

const testDatabaseUrl = "file:./login.test.db";
process.env.DATABASE_URL = testDatabaseUrl;

const prisma = new PrismaClient();
let app: Express;
let seededUserId: string;

const email = "login.user@example.com";
const password = "Correct-password-123";
const invalidCredentialsMessage = "Invalid email or password";

async function login(body: object) {
  return request(app).post("/api/auth/login").send(body);
}

beforeAll(async () => {
  await prisma.$connect();
  app = (await import("../../app")).default;
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      name: "Login User",
      email,
      passwordHash,
      role: "USER",
    },
  });
  seededUserId = user.id;
});

afterEach(async () => {
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/auth/login", () => {
  it("returns 200 with a user and token for valid credentials", async () => {
    const response = await login({ email, password });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      email,
      role: "USER",
    });
    expect(response.body.token).toEqual(expect.any(String));
  });

  it("returns 401 with a generic message for a wrong password", async () => {
    const response = await login({ email, password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe(invalidCredentialsMessage);
  });

  it("returns the same 401 message for an unknown email", async () => {
    const response = await login({
      email: "unknown@example.com",
      password,
    });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe(invalidCredentialsMessage);
  });

  it("returns 400 when required fields are missing", async () => {
    const response = await login({ email });

    expect(response.status).toBe(400);
  });

  it("includes the user id and role in the token payload", async () => {
    const response = await login({ email, password });
    const payload = jwt.decode(response.body.token);

    expect(payload).toMatchObject({
      sub: seededUserId,
      role: "USER",
    });
  });
});
