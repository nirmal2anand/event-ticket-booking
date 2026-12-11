import type { RequestHandler } from "express";
import { AuthService } from "./service";

export function createRegisterController(
  authService: AuthService,
): RequestHandler {
  return async (request, response, next) => {
    try {
      const registration = await authService.register(request.body);
      response.status(201).json(registration);
    } catch (error) {
      next(error);
    }
  };
}

export function createLoginController(
  authService: AuthService,
): RequestHandler {
  return async (request, response, next) => {
    try {
      const authentication = await authService.login(request.body);
      response.status(200).json(authentication);
    } catch (error) {
      next(error);
    }
  };
}
