import type { RequestHandler } from "express";
import { AppError } from "../../errors/AppError";
import { EventService } from "./service";
import { searchEventsSchema } from "./schemas";

export function createEventController(
  eventService: EventService,
): RequestHandler {
  return async (request, response, next) => {
    try {
      const event = await eventService.create(request.body);
      response.status(201).json(event);
    } catch (error) {
      next(error);
    }
  };
}

export function createUpdateEventController(
  eventService: EventService,
): RequestHandler {
  return async (request, response, next) => {
    const id = request.params.id;
    if (typeof id !== "string") {
      next(
        new AppError("Invalid event id.", 400, "VALIDATION_ERROR", [
          { path: "id", message: "Expected a single event id." },
        ]),
      );
      return;
    }

    try {
      const event = await eventService.update(id, request.body);
      response.status(200).json(event);
    } catch (error) {
      next(error);
    }
  };
}

export function createDeleteEventController(
  eventService: EventService,
): RequestHandler {
  return async (request, response, next) => {
    const id = request.params.id;
    if (typeof id !== "string") {
      next(
        new AppError("Invalid event id.", 400, "VALIDATION_ERROR", [
          { path: "id", message: "Expected a single event id." },
        ]),
      );
      return;
    }

    try {
      await eventService.delete(id);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}

export function createAddSeatsController(
  eventService: EventService,
): RequestHandler {
  return async (request, response, next) => {
    const id = request.params.id;
    if (typeof id !== "string") {
      next(
        new AppError("Invalid event id.", 400, "VALIDATION_ERROR", [
          { path: "id", message: "Expected a single event id." },
        ]),
      );
      return;
    }

    try {
      const event = await eventService.addSeats(id, request.body);
      response.status(200).json(event);
    } catch (error) {
      next(error);
    }
  };
}

export function createListEventsController(
  eventService: EventService,
): RequestHandler {
  return async (_request, response, next) => {
    try {
      const events = await eventService.listUpcoming();
      response.status(200).json(events);
    } catch (error) {
      next(error);
    }
  };
}

export function createSearchEventsController(
  eventService: EventService,
): RequestHandler {
  return async (request, response, next) => {
    const result = searchEventsSchema.safeParse(request.query);

    if (!result.success) {
      next(
        new AppError(
          "Request validation failed",
          400,
          "VALIDATION_ERROR",
          result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        ),
      );
      return;
    }

    try {
      const events = await eventService.search(result.data);
      response.status(200).json(events);
    } catch (error) {
      next(error);
    }
  };
}
