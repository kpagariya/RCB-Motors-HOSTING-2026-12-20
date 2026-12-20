import { z } from "zod";
import { isoDateSchema } from "./common.js";
import {
  BODY_TYPES,
  CAR_STATUSES,
  FUEL_TYPES,
  INSPECTION_RESULTS,
  INSURANCE_TYPES,
  TRANSMISSIONS
} from "./enums.js";
import { showroomPublicSchema } from "./showroom.js";

export const carImageSchema = z.object({
  id: z.string(),
  url: z.string(),
  thumbnailUrl: z.string(),
  alt: z.string(),
  order: z.number().int().nonnegative(),
  isCover: z.boolean()
});

export type CarImageDto = z.infer<typeof carImageSchema>;

export const inspectionItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  result: z.enum(INSPECTION_RESULTS),
  note: z.string().nullable(),
  order: z.number().int().nonnegative()
});

export type InspectionItemDto = z.infer<typeof inspectionItemSchema>;

export const carStatusHistorySchema = z.object({
  id: z.string(),
  status: z.enum(CAR_STATUSES),
  note: z.string().nullable(),
  createdAt: isoDateSchema
});

export type CarStatusHistoryDto = z.infer<typeof carStatusHistorySchema>;

export const priceHistorySchema = z.object({
  id: z.string(),
  price: z.number().int().nonnegative(),
  note: z.string().nullable(),
  createdAt: isoDateSchema
});

export type PriceHistoryDto = z.infer<typeof priceHistorySchema>;

export const carExpenseSchema = z.object({
  id: z.string(),
  label: z.string(),
  amount: z.number().int().nonnegative(),
  date: isoDateSchema
});

export type CarExpenseDto = z.infer<typeof carExpenseSchema>;

/** Fields a public visitor is allowed to see. Admin-only fields are excluded. */
export const carPublicSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  slug: z.string(),
  make: z.string(),
  model: z.string(),
  variant: z.string(),
  title: z.string(),
  yearOfManufacture: z.number().int(),
  yearOfRegistration: z.number().int(),
  ownerCount: z.number().int().min(1),
  fuelType: z.enum(FUEL_TYPES),
  bsNorm: z.string(),
  transmission: z.enum(TRANSMISSIONS),
  bodyType: z.enum(BODY_TYPES),
  colour: z.string(),
  kmsDriven: z.number().int().nonnegative(),
  registrationCode: z.string(),
  insuranceType: z.enum(INSURANCE_TYPES),
  insuranceValidTill: isoDateSchema,
  servicePackage: z.string().nullable(),
  servicePackageValidTill: isoDateSchema.nullable(),
  warrantyText: z.string().nullable(),
  engineCc: z.number().int().nonnegative(),
  powerBhp: z.number().int().positive(),
  seats: z.number().int().positive(),
  price: z.number().int().nonnegative(),
  /** RCB Assurance checks verified by staff for this car (detail responses). */
  nonAccidental: z.boolean(),
  nonFlooded: z.boolean(),
  genuineKms: z.boolean(),
  serviceHistory: z.boolean(),
  cleanPaperwork: z.boolean(),
  features: z.array(z.string()),
  customSpecs: z.record(z.unknown()).nullable(),
  description: z.string(),
  inspectionItems: z.array(inspectionItemSchema),
  documents: z.array(z.string()),
  status: z.enum(CAR_STATUSES),
  isFeatured: z.boolean(),
  featuredOrder: z.number().int().nullable(),
  showroom: showroomPublicSchema,
  images: z.array(carImageSchema),
  seoTitle: z.string(),
  seoDescription: z.string(),
  ogImage: z.string().nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type CarPublic = z.infer<typeof carPublicSchema>;

/** Full vehicle record for authenticated staff. */
export const carAdminSchema = carPublicSchema.extend({
  showroomId: z.string(),
  purchaseDate: isoDateSchema.nullable(),
  purchasePrice: z.number().int().nullable(),
  floorPrice: z.number().int().nullable(),
  expenses: z.array(carExpenseSchema),
  soldPrice: z.number().int().nullable(),
  soldDate: isoDateSchema.nullable(),
  buyerName: z.string().nullable(),
  buyerPhone: z.string().nullable(),
  reservedUntil: isoDateSchema.nullable(),
  tokenAmount: z.number().int().nullable(),
  viewCount: z.number().int().nonnegative(),
  priceHistory: z.array(priceHistorySchema),
  statusHistory: z.array(carStatusHistorySchema)
});

export type CarAdmin = z.infer<typeof carAdminSchema>;

export const carListItemSchema = carPublicSchema.pick({
  id: true,
  stockId: true,
  slug: true,
  make: true,
  model: true,
  variant: true,
  title: true,
  yearOfManufacture: true,
  yearOfRegistration: true,
  ownerCount: true,
  fuelType: true,
  transmission: true,
  bodyType: true,
  colour: true,
  kmsDriven: true,
  registrationCode: true,
  engineCc: true,
  powerBhp: true,
  seats: true,
  price: true,
  features: true,
  status: true,
  isFeatured: true,
  featuredOrder: true,
  images: true,
  createdAt: true
});

export type CarListItem = z.infer<typeof carListItemSchema>;

/**
 * Public list item plus a derived price-drop signal. `previousPrice` is the
 * most recent distinct list price before the current one when — and only
 * when — that price was higher; the price history itself is never exposed.
 */
export const carPublicListItemSchema = carListItemSchema.extend({
  previousPrice: z.number().int().nonnegative().nullable(),
  hasPriceDropped: z.boolean()
});
export type CarPublicListItem = z.infer<typeof carPublicListItemSchema>;

/** Full public detail, with the same derived price-drop signal as the list. */
export const carPublicDetailSchema = carPublicSchema.extend({
  previousPrice: z.number().int().nonnegative().nullable(),
  hasPriceDropped: z.boolean()
});

export type CarPublicDetail = z.infer<typeof carPublicDetailSchema>;

export const carPublicListResponseSchema = z.object({
  items: z.array(carPublicListItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  makes: z.array(z.object({ make: z.string(), count: z.number().int().nonnegative() }))
});

export type CarPublicListResponse = z.infer<typeof carPublicListResponseSchema>;

/* -------------------------------------------------------------------------- */
/* Admin inventory input and response contracts                               */
/* -------------------------------------------------------------------------- */

const emptyToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const normaliseDate = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return `${value}T00:00:00.000Z`;
  }
  return value;
};

/** Date accepted as an ISO timestamp or a yyyy-mm-dd form value. */
export const requiredDateInputSchema = z.preprocess(
  normaliseDate,
  z.string().datetime({ offset: true, message: "Enter a valid date" })
);

export const optionalDateInputSchema = z.preprocess(
  normaliseDate,
  z.string().datetime({ offset: true }).nullable()
);

const nullableText = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable()).optional();

const numberFromInput = (minimum: number, maximum: number) =>
  z.coerce.number().int().min(minimum).max(maximum);

export const carExpenseInputSchema = z.object({
  label: z.string().trim().min(1, "Add an expense label").max(80),
  amount: numberFromInput(0, 100_000_000),
  date: requiredDateInputSchema
});

export type CarExpenseInput = z.infer<typeof carExpenseInputSchema>;

export const inspectionItemInputSchema = z.object({
  name: z.string().trim().min(1, "Name the inspection point").max(100),
  result: z.enum(INSPECTION_RESULTS),
  note: nullableText(300),
  order: z.number().int().min(0).optional()
});

export type InspectionItemInput = z.infer<typeof inspectionItemInputSchema>;

const customSpecsInputSchema = z
  .record(z.string().trim().min(1).max(60), z.string().trim().max(300))
  .nullable()
  .optional();

/** The fields shared by create and update. */
const carBaseInputSchema = z.object({
  make: z.string().trim().min(1, "Enter the make").max(60),
  model: z.string().trim().min(1, "Enter the model").max(60),
  variant: z.string().trim().min(1, "Enter the variant").max(80),
  yearOfManufacture: numberFromInput(1950, 2100),
  yearOfRegistration: numberFromInput(1950, 2100).optional(),
  ownerCount: numberFromInput(1, 10).default(1),
  fuelType: z.enum(FUEL_TYPES),
  bsNorm: z.string().trim().min(1).max(40).default("BS6"),
  transmission: z.enum(TRANSMISSIONS),
  bodyType: z.enum(BODY_TYPES),
  colour: z.string().trim().min(1, "Enter the colour").max(50),
  kmsDriven: numberFromInput(0, 2_000_000),
  registrationCode: z.string().trim().min(1, "Enter the registration code").max(12),
  insuranceType: z.enum(INSURANCE_TYPES),
  insuranceValidTill: requiredDateInputSchema,
  servicePackage: nullableText(160),
  servicePackageValidTill: optionalDateInputSchema,
  warrantyText: nullableText(300),
  engineCc: numberFromInput(0, 10_000),
  powerBhp: numberFromInput(1, 2_000),
  seats: numberFromInput(1, 12),
  price: numberFromInput(0, 1_000_000_000),
  nonAccidental: z.boolean().default(false),
  nonFlooded: z.boolean().default(false),
  genuineKms: z.boolean().default(false),
  serviceHistory: z.boolean().default(false),
  cleanPaperwork: z.boolean().default(false),
  features: z.array(z.string().trim().min(1).max(100)).max(80).default([]),
  customSpecs: customSpecsInputSchema,
  description: z.string().trim().max(8_000).default(""),
  documents: z.array(z.string().trim().min(1).max(120)).max(40).default([]),
  status: z.enum(CAR_STATUSES).default("DRAFT"),
  isFeatured: z.boolean().default(false),
  featuredOrder: z.number().int().min(0).max(999).nullable().optional(),
  showroomId: z.string().trim().min(1, "Choose a showroom").max(64),
  seoTitle: z.string().trim().max(120).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  ogImage: nullableText(500),
  inspectionItems: z.array(inspectionItemInputSchema).max(40).default([]),
  purchaseDate: optionalDateInputSchema,
  purchasePrice: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  floorPrice: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  soldPrice: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  soldDate: optionalDateInputSchema,
  buyerName: nullableText(80),
  buyerPhone: nullableText(20),
  reservedUntil: optionalDateInputSchema,
  tokenAmount: z.number().int().min(0).max(100_000_000).nullable().optional(),
  expenses: z.array(carExpenseInputSchema).max(40).default([])
});

export const carCreateSchema = carBaseInputSchema;
export type CarCreateInput = z.infer<typeof carCreateSchema>;

export const carUpdateSchema = carBaseInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);
export type CarUpdateInput = z.infer<typeof carUpdateSchema>;

export const carStatusChangeSchema = z
  .object({
    status: z.enum(CAR_STATUSES),
    note: nullableText(300),
    reservedUntil: optionalDateInputSchema,
    tokenAmount: z.number().int().min(0).max(100_000_000).nullable().optional(),
    soldPrice: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
    soldDate: optionalDateInputSchema,
    buyerName: nullableText(80),
    buyerPhone: nullableText(20)
  })
  .superRefine((value, ctx) => {
    if (value.status === "SOLD") {
      if (value.soldPrice === undefined || value.soldPrice === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["soldPrice"],
          message: "Enter the sold price"
        });
      }
      if (!value.buyerName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["buyerName"],
          message: "Enter the buyer's name"
        });
      }
    }
  });

export type CarStatusChangeInput = z.infer<typeof carStatusChangeSchema>;

export const carReserveSchema = z.object({
  tokenAmount: z.number().int().min(0).max(100_000_000),
  reservedUntil: requiredDateInputSchema,
  note: nullableText(300)
});

export type CarReserveInput = z.infer<typeof carReserveSchema>;

export const carSoldSchema = z.object({
  soldPrice: z.number().int().min(0).max(1_000_000_000),
  soldDate: optionalDateInputSchema,
  buyerName: z.string().trim().min(1, "Enter the buyer's name").max(80),
  buyerPhone: nullableText(20),
  note: nullableText(300)
});

export type CarSoldInput = z.infer<typeof carSoldSchema>;

export const carPriceChangeSchema = z.object({
  price: z.number().int().min(0).max(1_000_000_000),
  note: nullableText(200)
});

export type CarPriceChangeInput = z.infer<typeof carPriceChangeSchema>;

export const carFeaturedSchema = z.object({
  isFeatured: z.boolean(),
  featuredOrder: z.number().int().min(0).max(999).nullable().optional()
});

export type CarFeaturedInput = z.infer<typeof carFeaturedSchema>;

export const BULK_CAR_STATUSES = ["AVAILABLE", "RESERVED", "COMING_SOON", "DRAFT"] as const;

export const carBulkStatusSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, "Select at least one car").max(100),
  status: z.enum(BULK_CAR_STATUSES),
  note: nullableText(300)
});

export type CarBulkStatusInput = z.infer<typeof carBulkStatusSchema>;

export const carImageReorderSchema = z.object({
  imageIds: z.array(z.string().trim().min(1)).min(1).max(30)
});

export type CarImageReorderInput = z.infer<typeof carImageReorderSchema>;

export const CAR_SORT_FIELDS = [
  "createdAt",
  "price",
  "yearOfManufacture",
  "kmsDriven",
  "title",
  "status",
  "featuredOrder",
  "updatedAt"
] as const;

export type CarSortField = (typeof CAR_SORT_FIELDS)[number];

const csvList = (max: number, maxLength = 2600) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .slice(0, max)
    )
    .optional();

const csvIntList = (max: number) =>
  z
    .string()
    .trim()
    .max(200)
    .transform((value) =>
      value
        .split(",")
        .map((item) => Number.parseInt(item.trim(), 10))
        .filter((item) => Number.isInteger(item) && item >= 1 && item <= 10)
        .slice(0, max)
    )
    .optional();

export const carListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(CAR_STATUSES).optional(),
  make: z.string().trim().max(60).optional(),
  model: z.string().trim().max(60).optional(),
  colour: z.string().trim().max(60).optional(),
  ownerCount: z.coerce.number().int().min(1).max(10).optional(),
  bodyType: z.enum(BODY_TYPES).optional(),
  fuelType: z.enum(FUEL_TYPES).optional(),
  transmission: z.enum(TRANSMISSIONS).optional(),
  /** Multi-select values sent as comma-separated lists. */
  makes: csvList(20),
  models: csvList(30),
  colours: csvList(30),
  /** Owner counts; the value 3 matches three-or-more owners on public filters. */
  ownerCounts: csvIntList(5),
  /** Public ids for client-side favourites (wishlist) lookups. */
  ids: csvList(100),
  bodyTypes: csvList(20),
  fuelTypes: csvList(10),
  transmissions: csvList(5),
  featured: z.enum(["true", "false"]).optional(),
  yearMin: z.coerce.number().int().min(1950).max(2100).optional(),
  yearMax: z.coerce.number().int().min(1950).max(2100).optional(),
  kmsMin: z.coerce.number().int().min(0).optional(),
  kmsMax: z.coerce.number().int().min(0).optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  sort: z.enum(CAR_SORT_FIELDS).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
}).superRefine((value, ctx) => {
  const ranges: Array<[number | undefined, number | undefined, string, string]> = [
    [value.priceMin, value.priceMax, "priceMin", "priceMax"],
    [value.yearMin, value.yearMax, "yearMin", "yearMax"],
    [value.kmsMin, value.kmsMax, "kmsMin", "kmsMax"]
  ];
  for (const [min, max, minKey, maxKey] of ranges) {
    if (min !== undefined && max !== undefined && min > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [minKey],
        message: `${minKey} must be less than or equal to ${maxKey}`
      });
    }
  }
});

export type CarListQuery = z.infer<typeof carListQuerySchema>;

/* -------------------------------------------------------------------------- */
/* Public filter facets (GET /api/cars/filters)                               */
/* -------------------------------------------------------------------------- */

/** Optional brand scoping for the dependent model list. */
export const carFiltersQuerySchema = z.object({
  make: z.string().trim().max(60).optional(),
  makes: csvList(20)
});

export type CarFiltersQuery = z.infer<typeof carFiltersQuerySchema>;

export const carFiltersSchema = z.object({
  total: z.number().int().nonnegative(),
  makes: z.array(z.object({ make: z.string(), count: z.number().int().nonnegative() })),
  models: z.array(
    z.object({
      make: z.string(),
      model: z.string(),
      count: z.number().int().nonnegative()
    })
  ),
  bodyTypes: z.array(
    z.object({ bodyType: z.enum(BODY_TYPES), count: z.number().int().nonnegative() })
  ),
  fuelTypes: z.array(
    z.object({ fuelType: z.enum(FUEL_TYPES), count: z.number().int().nonnegative() })
  ),
  transmissions: z.array(
    z.object({
      transmission: z.enum(TRANSMISSIONS),
      count: z.number().int().nonnegative()
    })
  ),
  colours: z.array(z.object({ colour: z.string(), count: z.number().int().nonnegative() })),
  ownerCounts: z.array(
    z.object({ ownerCount: z.number().int().min(1), count: z.number().int().nonnegative() })
  ),
  priceMin: z.number().int().nonnegative().nullable(),
  priceMax: z.number().int().nonnegative().nullable(),
  yearMin: z.number().int().nullable(),
  yearMax: z.number().int().nullable(),
  kmsMin: z.number().int().nonnegative().nullable(),
  kmsMax: z.number().int().nonnegative().nullable()
});

export type CarFilters = z.infer<typeof carFiltersSchema>;

/** Inventory row. Cost fields are omitted for managers and staff. */
export const adminCarListItemSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  slug: z.string(),
  make: z.string(),
  model: z.string(),
  variant: z.string(),
  title: z.string(),
  yearOfManufacture: z.number().int(),
  yearOfRegistration: z.number().int(),
  ownerCount: z.number().int().min(1),
  fuelType: z.enum(FUEL_TYPES),
  bsNorm: z.string(),
  transmission: z.enum(TRANSMISSIONS),
  bodyType: z.enum(BODY_TYPES),
  colour: z.string(),
  kmsDriven: z.number().int().nonnegative(),
  registrationCode: z.string(),
  insuranceType: z.enum(INSURANCE_TYPES),
  insuranceValidTill: isoDateSchema,
  servicePackage: z.string().nullable(),
  servicePackageValidTill: isoDateSchema.nullable(),
  price: z.number().int().nonnegative(),
  nonAccidental: z.boolean(),
  nonFlooded: z.boolean(),
  genuineKms: z.boolean(),
  serviceHistory: z.boolean(),
  cleanPaperwork: z.boolean(),
  status: z.enum(CAR_STATUSES),
  isFeatured: z.boolean(),
  featuredOrder: z.number().int().nullable(),
  reservedUntil: isoDateSchema.nullable(),
  images: z.array(carImageSchema),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
  /** Owner-only commercial context. */
  daysInStock: z.number().int().nonnegative().optional(),
  expensesTotal: z.number().int().nonnegative().optional(),
  profit: z.number().int().nullable().optional()
});

export type AdminCarListItem = z.infer<typeof adminCarListItemSchema>;

export const adminCarListResponseSchema = z.object({
  items: z.array(adminCarListItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().nonnegative()
});

export type AdminCarListResponse = z.infer<typeof adminCarListResponseSchema>;

/** Full record. Commercial fields are optional because managers never receive them. */
export const carAdminDetailSchema = carAdminSchema
  .extend({
    daysInStock: z.number().int().nonnegative().optional(),
    expensesTotal: z.number().int().nonnegative().optional(),
    profit: z.number().int().nullable().optional()
  })
  .partial({
    purchaseDate: true,
    purchasePrice: true,
    floorPrice: true,
    expenses: true,
    soldPrice: true,
    soldDate: true,
    buyerName: true,
    buyerPhone: true,
    tokenAmount: true
  });

export type CarAdminDetail = z.infer<typeof carAdminDetailSchema>;

export const carBulkStatusResponseSchema = z.object({
  updated: z.number().int().nonnegative()
});

export type CarBulkStatusResponse = z.infer<typeof carBulkStatusResponseSchema>;

/** "61.75" for ₹61,75,000 — used in WhatsApp listings. */
export function lakhString(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "0";
  return (price / 100_000).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}
