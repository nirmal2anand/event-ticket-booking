import { z } from "zod";

export const eventCategorySchema = z.enum([
  "CONCERT",
  "CONFERENCE",
  "SPORTS",
  "THEATRE",
]);

export const createEventSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  venue: z.string().trim().min(1),
  category: eventCategorySchema,
  dateTime: z.coerce.date(),
  ticketPrice: z.number().int().nonnegative(),
  seatsAvailable: z.number().int().nonnegative(),
});

export const updateEventSchema = createEventSchema;

export const addSeatsSchema = z.object({
  seats: z.number().int().positive(),
});

const priceQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number);

export const searchEventsSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: eventCategorySchema.optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
    minPrice: priceQuerySchema.optional(),
    maxPrice: priceQuerySchema.optional(),
  })
  .superRefine((filters, context) => {
    if (
      filters.dateFrom &&
      filters.dateTo &&
      filters.dateFrom > filters.dateTo
    ) {
      context.addIssue({
        code: "custom",
        message: "dateFrom must be on or before dateTo",
        path: ["dateFrom"],
      });
    }

    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      context.addIssue({
        code: "custom",
        message: "minPrice must be less than or equal to maxPrice",
        path: ["minPrice"],
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
