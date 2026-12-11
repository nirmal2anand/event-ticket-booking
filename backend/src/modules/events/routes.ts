import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/authenticate";
import { requireAdmin } from "../../middleware/requireAdmin";
import { validate } from "../../middleware/validate";
import {
  createAddSeatsController,
  createDeleteEventController,
  createEventController,
  createListEventsController,
  createSearchEventsController,
  createUpdateEventController,
} from "./controller";
import { PrismaEventRepository } from "./repository";
import {
  addSeatsSchema,
  createEventSchema,
  updateEventSchema,
} from "./schemas";
import { EventService } from "./service";

const router = Router();
const eventService = new EventService(new PrismaEventRepository(prisma));

router.get("/search", authenticate, createSearchEventsController(eventService));

router.post(
  "/:id/add-seats",
  authenticate,
  requireAdmin,
  validate(addSeatsSchema),
  createAddSeatsController(eventService),
);

router.delete(
  "/:id",
  authenticate,
  requireAdmin,
  createDeleteEventController(eventService),
);

router.put(
  "/:id",
  authenticate,
  requireAdmin,
  validate(updateEventSchema),
  createUpdateEventController(eventService),
);

router.get("/", authenticate, createListEventsController(eventService));

router.post(
  "/",
  authenticate,
  requireAdmin,
  validate(createEventSchema),
  createEventController(eventService),
);

export default router;
