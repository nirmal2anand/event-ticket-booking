import { describe, expect, it } from "@jest/globals";
import express from "express";
import jwt = require("jsonwebtoken");
import request from "supertest";
import { authenticate } from "./authenticate";
import { requireAdmin } from "./requireAdmin";

const testSecret = "middleware-test-secret";
const userId = "3a8b2f3c-4d5e-6789-8abc-1234567890ab";
process.env.JWT_SECRET = testSecret;

function createToken(role: string): string {
  return jwt.sign({ role }, testSecret, { subject: userId });
}

function createProtectedApp() {
  const app = express();
  app.get("/protected", authenticate, (request, response) => {
    response.json(Reflect.get(request, "user"));
  });
  return app;
}

describe("authenticate middleware", () => {
  it("returns 401 when the Authorization header is missing", async () => {
    const response = await request(createProtectedApp()).get("/protected");

    expect(response.status).toBe(401);
  });

  it("returns 401 for a malformed token", async () => {
    const response = await request(createProtectedApp())
      .get("/protected")
      .set("Authorization", "Bearer not-a-jwt");

    expect(response.status).toBe(401);
  });

  it("returns 401 for an expired token", async () => {
    const expiredToken = jwt.sign(
      { role: "USER", exp: Math.floor(Date.now() / 1000) - 10 },
      testSecret,
      { subject: userId },
    );
    const response = await request(createProtectedApp())
      .get("/protected")
      .set("Authorization", `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
  });

  it("attaches the authenticated user to the request", async () => {
    const response = await request(createProtectedApp())
      .get("/protected")
      .set("Authorization", `Bearer ${createToken("USER")}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: userId, role: "USER" });
  });
});

describe("requireAdmin middleware", () => {
  it("returns 403 for an authenticated non-admin user", async () => {
    const app = express();
    app.get(
      "/admin",
      authenticate,
      requireAdmin,
      (_request, response) => response.sendStatus(200),
    );

    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${createToken("USER")}`);

    expect(response.status).toBe(403);
  });
});
