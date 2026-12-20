import { z } from "zod";
import { idSchema, isoDateSchema } from "./common.js";

export const showroomPublicSchema = z.object({
  id: idSchema,
  name: z.string(),
  slug: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string().nullable(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  mapUrl: z.string().nullable(),
  openingHours: z.string(),
  isActive: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type ShowroomPublic = z.infer<typeof showroomPublicSchema>;

export const showroomListSchema = z.array(showroomPublicSchema);
export type ShowroomList = z.infer<typeof showroomListSchema>;
