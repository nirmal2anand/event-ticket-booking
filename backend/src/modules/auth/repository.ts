import type { PrismaClient, User } from "@prisma/client";

export type NewUser = Pick<
  User,
  "email" | "name" | "passwordHash" | "role"
>;

export interface AuthRepository {
  findByEmail(email: string): Promise<User | null>;
  createUser(data: NewUser): Promise<User>;
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  createUser(data: NewUser): Promise<User> {
    return this.prisma.user.create({ data });
  }
}
