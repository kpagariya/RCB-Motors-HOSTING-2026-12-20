import { z } from "zod";
import { isoDateSchema } from "./common.js";
import { REVIEW_SOURCES } from "./enums.js";

/* -------------------------------------------------------------------------- */
/* Shared helpers                                                             */
/* -------------------------------------------------------------------------- */

const emptyToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const nullableText = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable()).optional();

const orderField = z.coerce.number().int().min(0).max(999).default(0);

export const statItemSchema = z.object({
  value: z.string().trim().max(60),
  label: z.string().trim().max(120)
});

export type StatItem = z.infer<typeof statItemSchema>;

/* -------------------------------------------------------------------------- */
/* Founders                                                                   */
/* -------------------------------------------------------------------------- */

export const founderPublicSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  tagline: z.string(),
  headline: z.string(),
  bio: z.array(z.string()),
  stats: z.array(statItemSchema),
  quote: z.string(),
  quoteAttribution: z.string(),
  phone: z.string().nullable(),
  photoUrl: z.string().nullable(),
  position: z.number().int().nonnegative()
});

export type FounderPublic = z.infer<typeof founderPublicSchema>;

export const founderAdminSchema = founderPublicSchema.extend({
  active: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type FounderAdmin = z.infer<typeof founderAdminSchema>;

export const founderInputSchema = z.object({
  name: z.string().trim().min(1, "Enter the founder's name").max(120),
  role: z.string().trim().min(1, "Enter the role").max(120),
  tagline: z.string().trim().max(300).default(""),
  headline: z.string().trim().max(300).default(""),
  bio: z.array(z.string().trim().max(4000)).max(20).default([]),
  stats: z.array(statItemSchema).max(10).default([]),
  quote: z.string().trim().max(600).default(""),
  quoteAttribution: z.string().trim().max(300).default(""),
  phone: nullableText(20),
  photoUrl: nullableText(600),
  position: orderField,
  active: z.boolean().default(true)
});

export type FounderInput = z.infer<typeof founderInputSchema>;

export const founderUpdateSchema = founderInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type FounderUpdateInput = z.infer<typeof founderUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Clients                                                                    */
/* -------------------------------------------------------------------------- */

export const clientPublicSchema = z.object({
  id: z.string(),
  name: z.string(),
  logoUrl: z.string().nullable(),
  position: z.number().int().nonnegative()
});

export type ClientPublic = z.infer<typeof clientPublicSchema>;

export const clientAdminSchema = clientPublicSchema.extend({
  active: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type ClientAdmin = z.infer<typeof clientAdminSchema>;

export const clientInputSchema = z.object({
  name: z.string().trim().min(1, "Enter the client name").max(160),
  logoUrl: nullableText(600),
  position: orderField,
  active: z.boolean().default(false)
});

export type ClientInput = z.infer<typeof clientInputSchema>;

export const clientUpdateSchema = clientInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Reviews                                                                    */
/* -------------------------------------------------------------------------- */

export const reviewPublicSchema = z.object({
  id: z.string(),
  authorName: z.string(),
  rating: z.number().int().min(1).max(5),
  text: z.string(),
  reviewDate: z.string(),
  source: z.enum(REVIEW_SOURCES),
  position: z.number().int().nonnegative()
});

export type ReviewPublic = z.infer<typeof reviewPublicSchema>;

export const reviewAdminSchema = reviewPublicSchema.extend({
  googleReviewId: z.string().nullable(),
  visible: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type ReviewAdmin = z.infer<typeof reviewAdminSchema>;

/** Manual review input. `source` and `googleReviewId` are set by the server. */
export const reviewInputSchema = z.object({
  authorName: z.string().trim().min(1, "Enter the author's name").max(120),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  text: z.string().trim().min(1, "Write the review text").max(4000),
  reviewDate: z.string().trim().max(80).default(""),
  visible: z.boolean().default(true),
  position: orderField
});

export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const reviewUpdateSchema = reviewInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type ReviewUpdateInput = z.infer<typeof reviewUpdateSchema>;

export const googleSyncResponseSchema = z.object({
  synced: z.number().int().nonnegative(),
  cached: z.boolean(),
  rating: z.number().nullable(),
  userRatingCount: z.number().int().nonnegative().nullable(),
  googleReviewCount: z.number().int().nonnegative().nullable(),
  lastSyncedAt: isoDateSchema.nullable()
});

export type GoogleSyncResponse = z.infer<typeof googleSyncResponseSchema>;

/* -------------------------------------------------------------------------- */
/* Site content (about + clients page text)                                   */
/* -------------------------------------------------------------------------- */

export const promiseItemSchema = z.object({
  title: z.string().trim().max(120),
  description: z.string().trim().max(600)
});

export type PromiseItem = z.infer<typeof promiseItemSchema>;

export const principleItemSchema = z.object({
  title: z.string().trim().max(120),
  description: z.string().trim().max(600)
});

export type PrincipleItem = z.infer<typeof principleItemSchema>;

export const aboutContentSchema = z.object({
  heroTitle: z.string().trim().max(300),
  heroIntro: z.string().trim().max(1200),
  heroImageUrl: z.string().trim().max(600),
  promiseTitle: z.string().trim().max(300),
  promiseClosing: z.string().trim().max(1200),
  promises: z.array(promiseItemSchema).max(12),
  storyParagraphs: z.array(z.string().trim().max(4000)).max(20),
  storyBelief: z.string().trim().max(600),
  principles: z.array(principleItemSchema).max(12),
  stats: z.array(statItemSchema).max(12)
});

export type AboutContent = z.infer<typeof aboutContentSchema>;

export const clientsContentSchema = z.object({
  eyebrow: z.string().trim().max(120),
  headline: z.string().trim().max(300),
  intro: z.string().trim().max(1200),
  statValue: z.string().trim().max(60),
  statLabel: z.string().trim().max(120)
});

export type ClientsContent = z.infer<typeof clientsContentSchema>;

export const siteContentSchema = z.object({
  about: aboutContentSchema,
  clients: clientsContentSchema
});

export type SiteContent = z.infer<typeof siteContentSchema>;

export const siteContentUpdateSchema = z
  .object({
    about: aboutContentSchema.partial().optional(),
    clients: clientsContentSchema.partial().optional()
  })
  .refine((value) => value.about !== undefined || value.clients !== undefined, {
    message: "Provide about or clients content to update"
  });

export type SiteContentUpdate = z.infer<typeof siteContentUpdateSchema>;
