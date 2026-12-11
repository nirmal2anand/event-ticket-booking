import { describe, expect, it } from "@jest/globals";
import express from "express";
import request from "supertest";
import { errorHandler } from "../middleware/errorHandler";

describe("errorHandler", () => {
  it("returns a generic JSON response for unexpected errors", async () => {
    const app = express();
    app.get("/failure", (_request, _response, next) => {
      next(new Error("sensitive internal details"));
    });
    app.use(errorHandler);

    const response = await request(app).get("/failure");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Internal server error",
        details: [],
      },
    });
  });
});
