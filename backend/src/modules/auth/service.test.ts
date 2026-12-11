import { describe, expect, it } from "@jest/globals";
import { Prisma } from "@prisma/client";
import { AuthService } from "./service";
import type { AuthRepository } from "./repository";
import type { RegisterInput } from "./schemas";

process.env.JWT_SECRET = "auth-service-test-secret";

const registration: RegisterInput = {
  name: "Test User",
  email: "test@example.com",
  password: "a-strong-password",
};

function createService(
  createUser: AuthRepository["createUser"],
): AuthService {
  const repository: AuthRepository = {
    findByEmail: async () => null,
    createUser,
  };

  const passwordHasher = {
    hash: async () => "hashed-password",
    verify: async () => true,
  };

  return new AuthService(repository, passwordHasher);
}

function prismaError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Database constraint error", {
    code,
    clientVersion: "6.19.3",
  });
}

describe("AuthService.register repository errors", () => {
  it("maps a unique-constraint race to a conflict", async () => {
    const service = createService(async () => {
      throw prismaError("P2002");
    });

    await expect(service.register(registration)).rejects.toMatchObject({
      statusCode: 409,
      code: "CONFLICT",
    });
  });

  it("rethrows non-unique repository errors", async () => {
    const error = new Error("Database unavailable");
    const service = createService(async () => {
      throw error;
    });

    await expect(service.register(registration)).rejects.toBe(error);
  });
});
