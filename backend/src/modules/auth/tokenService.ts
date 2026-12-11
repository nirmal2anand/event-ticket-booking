import jwt = require("jsonwebtoken");

function expirationSeconds(configured: string): number {
  const match = /^(\d+)([smhd])$/.exec(configured);
  if (!match) {
    throw new Error("JWT_EXPIRES_IN must be a positive duration such as 1d.");
  }

  const amount = Number(match[1]);
  const secondsPerUnit: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 24 * 60 * 60,
  };
  const multiplier = secondsPerUnit[match[2]];
  const seconds = amount * multiplier;

  if (!Number.isSafeInteger(amount) || amount < 1 || !Number.isSafeInteger(seconds)) {
    throw new Error("JWT_EXPIRES_IN must be a positive duration.");
  }

  return seconds;
}

export class TokenService {
  private readonly secret: string;
  private readonly expiresInSeconds: number;

  constructor() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET must be configured.");
    }

    this.secret = secret;
    this.expiresInSeconds = expirationSeconds(
      process.env.JWT_EXPIRES_IN ?? "1d",
    );
  }

  sign(user: { id: string; role: string }): string {
    return jwt.sign(
      { role: user.role },
      this.secret,
      { subject: user.id, expiresIn: this.expiresInSeconds },
    );
  }
}
