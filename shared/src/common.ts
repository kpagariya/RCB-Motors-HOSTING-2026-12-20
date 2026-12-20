import { z } from "zod";

/** Opaque database identifier (Prisma cuid). */
export const idSchema = z.string().trim().min(1).max(64);

/** ISO-8601 timestamp as returned by the API (Prisma Date serialised by JSON). */
export const isoDateSchema = z.string().datetime({ offset: true });

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, "Enter a valid Indian mobile number");

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional()
  })
});

export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export function apiSuccessSchema<T extends z.ZodTypeAny>(data: T) {
  return z.object({ data });
}

export const healthSchema = z.object({
  status: z.literal("ok"),
  database: z.literal("up"),
  uptimeSeconds: z.number().nonnegative(),
  timestamp: isoDateSchema,
  version: z.string()
});

export type Health = z.infer<typeof healthSchema>;
