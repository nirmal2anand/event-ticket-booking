import { describe, expect, it } from "@jest/globals";
import request from "supertest";
import app from "./app";

describe("GET /api/health", () => {
  it("returns 200", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
  });
});
