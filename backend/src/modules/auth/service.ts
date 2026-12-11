import { Prisma, type User } from "@prisma/client";
import {
  ConflictError,
  UnauthorizedError,
} from "../../errors/AppError";
import type { LoginInput, RegisterInput } from "./schemas";
import type { AuthRepository } from "./repository";
import { PasswordHasher } from "./passwordHasher";
import { TokenService } from "./tokenService";

type PublicUser = Omit<User, "passwordHash">;

export interface AuthResult {
  user: PublicUser;
  token: string;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly passwordHasher = new PasswordHasher(),
    private readonly tokenService = new TokenService(),
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = input.email.toLowerCase();
    if (await this.repository.findByEmail(email)) {
      throw new ConflictError("An account with this email already exists.");
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    let user: User;

    try {
      user = await this.repository.createUser({
        name: input.name,
        email,
        passwordHash,
        role: "USER",
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictError("An account with this email already exists.");
      }
      throw error;
    }

    return this.createAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.repository.findByEmail(input.email.toLowerCase());
    if (
      !user ||
      !(await this.passwordHasher.verify(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedError("Invalid email or password");
    }

    return this.createAuthResult(user);
  }

  private createAuthResult(user: User): AuthResult {
    const publicUser: PublicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };

    return {
      user: publicUser,
      token: this.tokenService.sign(user),
    };
  }
}
