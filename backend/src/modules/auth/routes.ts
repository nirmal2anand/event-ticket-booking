import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { validate } from "../../middleware/validate";
import {
  createLoginController,
  createRegisterController,
} from "./controller";
import { PrismaAuthRepository } from "./repository";
import { loginSchema, registerSchema } from "./schemas";
import { AuthService } from "./service";

const router = Router();
const authService = new AuthService(new PrismaAuthRepository(prisma));

router.post(
  "/register",
  validate(registerSchema),
  createRegisterController(authService),
);

router.post(
  "/login",
  validate(loginSchema),
  createLoginController(authService),
);

export default router;
