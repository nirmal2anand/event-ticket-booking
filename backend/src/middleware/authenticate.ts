import type { RequestHandler } from "express";
import jwt = require("jsonwebtoken");
import type { AuthenticatedUser } from "../types/express";

function respondUnauthorized(
  response: Parameters<RequestHandler>[1],
): void {
  response.status(401).json({
    error: {
      code: "UNAUTHORIZED",
      message: "Authentication required",
      details: [],
    },
  });
}

export const authenticate: RequestHandler = (request, response, next) => {
  const authorization = request.header("Authorization");
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);
  const secret = process.env.JWT_SECRET;

  if (!match) {
    respondUnauthorized(response);
    return;
  }

  if (!secret) {
    next(new Error("JWT_SECRET must be configured."));
    return;
  }

  try {
    const payload = jwt.verify(match[1], secret);
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string"
    ) {
      respondUnauthorized(response);
      return;
    }

    const user: AuthenticatedUser = {
      id: payload.sub,
      role: payload.role,
    };
    request.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      respondUnauthorized(response);
      return;
    }
    next(error);
  }
};
