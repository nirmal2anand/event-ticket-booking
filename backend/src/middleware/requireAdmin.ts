import type { RequestHandler } from "express";

export const requireAdmin: RequestHandler = (request, response, next) => {
  if (!request.user) {
    response.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
        details: [],
      },
    });
    return;
  }

  if (request.user.role !== "ADMIN") {
    response.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Admin access required",
        details: [],
      },
    });
    return;
  }

  next();
};
