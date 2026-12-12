import { afterAll, describe, expect, it } from "@jest/globals";
import request from "supertest";

const frontendOrigin = "http://localhost:5173";
const previousCorsOrigin = process.env.CORS_ORIGIN;
process.env.CORS_ORIGIN = frontendOrigin;
const app = require("./app").default;

describe("CORS", () => {
  it("allows preflight requests from the configured frontend origin", async () => {
    const response = await request(app)
      .options("/api/health")
      .set("Origin", frontendOrigin)
      .set("Access-Control-Request-Method", "GET")
      .set("Access-Control-Request-Headers", "authorization");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(frontendOrigin);
    expect(response.headers["access-control-allow-headers"]).toContain(
      "authorization",
    );
  });
});

afterAll(() => {
  if (previousCorsOrigin === undefined) {
    delete process.env.CORS_ORIGIN;
  } else {
    process.env.CORS_ORIGIN = previousCorsOrigin;
  }
});
