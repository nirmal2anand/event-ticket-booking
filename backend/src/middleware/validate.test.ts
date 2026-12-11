import { describe, expect, it } from "@jest/globals";
import express from "express";
import request from "supertest";
import { z } from "zod";
import { validate } from "./validate";

function createApp() {
  const app = express();
  app.use(express.json());
  app.post(
    "/submit",
    validate(z.object({ name: z.string().min(1) })),
    (request, response) => {
      response.status(200).json(request.body);
    },
  );
  return app;
}

describe("validate middleware", () => {
  it("passes valid request data to the route", async () => {
    const response = await request(createApp())
      .post("/submit")
      .send({ name: "Ada" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ name: "Ada" });
  });

  it("returns a structured 400 response for invalid request data", async () => {
    const response = await request(createApp())
      .post("/submit")
      .send({ name: 42 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
