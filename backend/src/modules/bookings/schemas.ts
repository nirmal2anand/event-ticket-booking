import { z } from "zod";

export const createBookingSchema = z.object({
  tickets: z.number().int().positive(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
