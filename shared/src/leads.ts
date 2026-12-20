import { z } from "zod";
import {
  emailSchema,
  idSchema,
  indianPhoneSchema,
  isoDateSchema
} from "./common.js";
import {
  ENQUIRY_SOURCES,
  LEAD_STATUSES,
  TEST_DRIVE_STATUSES,
  TEST_DRIVE_VISIT_TYPES,
  NOTIFY_STATUSES
} from "./enums.js";

/* -------------------------------------------------------------------------- */
/* Public form input                                                          */
/* -------------------------------------------------------------------------- */

export const PREFERRED_CONTACT_TIMES = ["Morning", "Afternoon", "Evening"] as const;
export type PreferredContactTime = (typeof PREFERRED_CONTACT_TIMES)[number];

const emptyToUndefined = (value: unknown) =>
  value === "" || value === null || value === undefined ? undefined : value;

export const enquiryCreateSchema = z.object({
  carId: idSchema.optional(),
  name: z.string().trim().min(2).max(80),
  phone: indianPhoneSchema,
  email: emailSchema.optional().or(z.literal("")),
  message: z.string().trim().min(10).max(1500),
  source: z.enum(ENQUIRY_SOURCES).optional(),
  /** When the visitor would like to be contacted; folded into the stored message. */
  preferredContactTime: z.preprocess(
    emptyToUndefined,
    z.enum(PREFERRED_CONTACT_TIMES).optional()
  ),
  /** Honeypot: real visitors never fill this in. Bots that do are silently dropped. */
  website: z.string().trim().max(500).optional(),
  /** Minimum time to submit (ms). Client sets this when form loads; server validates >= 3000ms. */
  formLoadedAt: z.coerce.number().int().positive().optional()
});

export type EnquiryCreateInput = z.infer<typeof enquiryCreateSchema>;

export const sellLeadCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: indianPhoneSchema,
  email: emailSchema.optional().or(z.literal("")),
  make: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(80),
  year: z.number().int().min(1990).max(new Date().getFullYear() + 1),
  kmsDriven: z.number().int().min(0).max(1_000_000),
  ownerCount: z.number().int().min(1).max(10).default(1),
  expectedPrice: z.number().int().min(0).max(100_000_000).optional(),
  city: z.string().trim().min(1).max(80),
  message: z.string().trim().max(1500).optional().or(z.literal("")),
  /** URLs returned by the sell-lead photo upload (multipart path stores them server-side). */
  photos: z
    .array(
      z
        .string()
        .trim()
        .max(600)
        .regex(/^\/uploads\/sell-leads\/[a-z0-9./-]+$/i, "Use a photo uploaded through the form")
    )
    .max(6)
    .optional(),
  /** Honeypot: real visitors never fill this in. Bots that do are silently dropped. */
  website: z.string().trim().max(500).optional(),
  /** Minimum time to submit (ms). Client sets this when form loads; server validates >= 3000ms. */
  formLoadedAt: z.coerce.number().int().positive().optional()
});

export type SellLeadCreateInput = z.infer<typeof sellLeadCreateSchema>;

export const testDriveCreateSchema = z
  .object({
    carId: idSchema,
    name: z.string().trim().min(2).max(80),
    phone: indianPhoneSchema,
    email: emailSchema.optional().or(z.literal("")),
    preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    preferredTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM"),
    visitType: z.preprocess(
      emptyToUndefined,
      z.enum(TEST_DRIVE_VISIT_TYPES).default("SHOWROOM")
    ),
    showroomId: z.preprocess(emptyToUndefined, idSchema.optional()),
    notes: z.string().trim().max(1000).optional().or(z.literal("")),
    /** Honeypot: real visitors never fill this in. Bots that do are silently dropped. */
    website: z.string().trim().max(500).optional(),
    /** Minimum time to submit (ms). Client sets this when form loads; server validates >= 3000ms. */
    formLoadedAt: z.coerce.number().int().positive().optional()
  })
  .refine((value) => value.visitType !== "SHOWROOM" || Boolean(value.showroomId), {
    message: "Choose a showroom for a showroom test drive",
    path: ["showroomId"]
  });

export type TestDriveCreateInput = z.infer<typeof testDriveCreateSchema>;

export const notifyCreateSchema = z.object({
  carId: idSchema.optional(),
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: indianPhoneSchema.optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  /** Honeypot: real visitors never fill this in. Bots that do are silently dropped. */
  website: z.string().trim().max(500).optional(),
  /** Minimum time to submit (ms). Client sets this when form loads; server validates >= 3000ms. */
  formLoadedAt: z.coerce.number().int().positive().optional()
});

export type NotifyCreateInput = z.infer<typeof notifyCreateSchema>;

/* -------------------------------------------------------------------------- */
/* Admin lead contracts                                                       */
/* -------------------------------------------------------------------------- */

export const LEAD_TYPES = ["ENQUIRY", "SELL", "TEST_DRIVE", "NOTIFY"] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const leadCarRefSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  title: z.string(),
  slug: z.string()
});

export type LeadCarRef = z.infer<typeof leadCarRefSchema>;

export const leadSellCarSchema = z.object({
  make: z.string(),
  model: z.string(),
  year: z.number().int(),
  kmsDriven: z.number().int().nonnegative(),
  ownerCount: z.number().int().positive().nullable(),
  expectedPrice: z.number().int().nonnegative().nullable(),
  city: z.string().nullable(),
  photos: z.array(z.string())
});

export type LeadSellCar = z.infer<typeof leadSellCarSchema>;

/** One normalised row used by every lead tab. */
export const leadItemSchema = z.object({
  id: z.string(),
  type: z.enum(LEAD_TYPES),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  message: z.string().nullable(),
  source: z.string(),
  status: z.string(),
  car: leadCarRefSchema.nullable(),
  sellCar: leadSellCarSchema.nullable(),
  preferredDate: isoDateSchema.nullable(),
  preferredTime: z.string().nullable(),
  visitType: z.string().nullable(),
  showroomName: z.string().nullable(),
  isRead: z.boolean(),
  adminNotes: z.string().nullable(),
  followUpAt: isoDateSchema.nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type LeadItem = z.infer<typeof leadItemSchema>;

export const leadListResponseSchema = z.object({
  items: z.array(leadItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative()
});

export type LeadListResponse = z.infer<typeof leadListResponseSchema>;

export const LEAD_DUE_FILTERS = ["today", "overdue", "upcoming", "any"] as const;
export type LeadDueFilter = (typeof LEAD_DUE_FILTERS)[number];

export const leadListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().trim().max(20).optional(),
  source: z.string().trim().max(30).optional(),
  due: z.enum(LEAD_DUE_FILTERS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(25),
  sort: z.enum(["createdAt", "followUpAt", "name"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc")
});

export type LeadListQuery = z.infer<typeof leadListQuerySchema>;

const nullableText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === undefined ? null : value),
    z.string().trim().max(max).nullable()
  ).optional();

export const leadFollowUpDateSchema = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) return null;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T09:00:00.000Z`;
    }
    return value;
  },
  z.string().datetime({ offset: true }).nullable()
);

export const leadUpdateSchema = z
  .object({
    status: z.string().trim().max(20).optional(),
    adminNotes: nullableText(3000),
    followUpAt: leadFollowUpDateSchema.optional(),
    isRead: z.boolean().optional()
  })
  .refine(
    (value) =>
      value.status !== undefined ||
      value.adminNotes !== undefined ||
      value.followUpAt !== undefined ||
      value.isRead !== undefined,
    { message: "Provide at least one field to update" }
  );

export type LeadUpdateInput = z.infer<typeof leadUpdateSchema>;

/** Statuses accepted by each lead type. */
export const LEAD_TYPE_STATUSES = {
  ENQUIRY: LEAD_STATUSES,
  SELL: LEAD_STATUSES,
  TEST_DRIVE: TEST_DRIVE_STATUSES,
  NOTIFY: NOTIFY_STATUSES
} as const;

export const leadSummarySchema = z.object({
  unread: z.object({
    ENQUIRY: z.number().int().nonnegative(),
    SELL: z.number().int().nonnegative(),
    TEST_DRIVE: z.number().int().nonnegative(),
    NOTIFY: z.number().int().nonnegative(),
    total: z.number().int().nonnegative()
  }),
  followUpsDue: z.number().int().nonnegative()
});

export type LeadSummary = z.infer<typeof leadSummarySchema>;
