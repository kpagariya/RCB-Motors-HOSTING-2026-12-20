import { z } from "zod";
import { idSchema, isoDateSchema } from "./common.js";
import { BANNER_PLACEMENTS, BODY_TYPES } from "./enums.js";
import { showroomPublicSchema } from "./showroom.js";
import { carPublicListItemSchema } from "./car.js";

/* -------------------------------------------------------------------------- */
/* Shared input helpers                                                       */
/* -------------------------------------------------------------------------- */

const emptyToNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : value;

const nullableText = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable()).optional();

const optionalDateInput = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) return null;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T00:00:00.000Z`;
    }
    return value;
  },
  z.string().datetime({ offset: true }).nullable()
).optional();

/**
 * End-date input (banner `endsAt`): a date-only value means the banner stays
 * live through the end of that day, so it expands to 23:59:59.999Z instead of
 * midnight at the start of the day (which hid dated banners a day early).
 */
const optionalEndDateInput = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) return null;
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T23:59:59.999Z`;
    }
    return value;
  },
  z.string().datetime({ offset: true }).nullable()
).optional();

const orderField = z.coerce.number().int().min(0).max(999).default(0);

/* -------------------------------------------------------------------------- */
/* Showrooms                                                                  */
/* -------------------------------------------------------------------------- */

export const showroomAdminSchema = showroomPublicSchema.extend({
  order: z.number().int().nonnegative()
});

export type ShowroomAdmin = z.infer<typeof showroomAdminSchema>;

export const showroomInputSchema = z.object({
  name: z.string().trim().min(2, "Enter the showroom name").max(120),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9-]*$/, "Use lower-case letters, numbers and hyphens")
    .optional(),
  addressLine1: z.string().trim().min(2, "Enter the address").max(160),
  addressLine2: nullableText(160),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(1).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit pincode"),
  phone: z.string().trim().min(6, "Enter a phone number").max(20),
  email: nullableText(160),
  mapUrl: nullableText(600),
  openingHours: z.string().trim().min(2, "Enter the opening hours").max(200),
  isActive: z.boolean().default(true),
  order: orderField
});

export type ShowroomInput = z.infer<typeof showroomInputSchema>;

export const showroomUpdateSchema = showroomInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type ShowroomUpdateInput = z.infer<typeof showroomUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Banners                                                                    */
/* -------------------------------------------------------------------------- */

export const bannerAdminSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  imageUrl: z.string(),
  linkUrl: z.string().nullable(),
  placement: z.enum(BANNER_PLACEMENTS),
  isActive: z.boolean(),
  order: z.number().int().nonnegative(),
  startsAt: isoDateSchema.nullable(),
  endsAt: isoDateSchema.nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type BannerAdmin = z.infer<typeof bannerAdminSchema>;

export const bannerInputSchema = z.object({
  title: z.string().trim().min(2, "Enter a banner title").max(140),
  subtitle: nullableText(280),
  imageUrl: z.string().trim().min(1, "Add a banner image").max(600),
  linkUrl: nullableText(600),
  placement: z.enum(BANNER_PLACEMENTS),
  isActive: z.boolean().default(true),
  order: orderField,
  startsAt: optionalDateInput,
  endsAt: optionalEndDateInput
});

export type BannerInput = z.infer<typeof bannerInputSchema>;

export const bannerUpdateSchema = bannerInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type BannerUpdateInput = z.infer<typeof bannerUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Testimonials                                                               */
/* -------------------------------------------------------------------------- */

export const testimonialAdminSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  rating: z.number().int().min(1).max(5),
  quote: z.string(),
  carName: z.string().nullable(),
  isPublished: z.boolean(),
  order: z.number().int().nonnegative(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type TestimonialAdmin = z.infer<typeof testimonialAdminSchema>;

export const testimonialInputSchema = z.object({
  name: z.string().trim().min(2, "Enter the customer's name").max(80),
  city: z.string().trim().min(1, "Enter the city").max(80),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quote: z.string().trim().min(10, "Write the testimonial").max(1200),
  carName: nullableText(120),
  isPublished: z.boolean().default(true),
  order: orderField
});

export type TestimonialInput = z.infer<typeof testimonialInputSchema>;

export const testimonialUpdateSchema = testimonialInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type TestimonialUpdateInput = z.infer<typeof testimonialUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* FAQs                                                                       */
/* -------------------------------------------------------------------------- */

export const faqAdminSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  category: z.string(),
  order: z.number().int().nonnegative(),
  isPublished: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type FaqAdmin = z.infer<typeof faqAdminSchema>;

export const faqInputSchema = z.object({
  question: z.string().trim().min(5, "Write the question").max(300),
  answer: z.string().trim().min(10, "Write the answer").max(5000),
  category: z.string().trim().min(1).max(60).default("General"),
  order: orderField,
  isPublished: z.boolean().default(true)
});

export type FaqInput = z.infer<typeof faqInputSchema>;

export const faqUpdateSchema = faqInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type FaqUpdateInput = z.infer<typeof faqUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Blog posts                                                                 */
/* -------------------------------------------------------------------------- */

export const blogPostAdminSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  content: z.string(),
  coverImage: z.string(),
  author: z.string(),
  category: z.string(),
  readMinutes: z.number().int().nonnegative(),
  isPublished: z.boolean(),
  publishedAt: isoDateSchema.nullable(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema
});

export type BlogPostAdmin = z.infer<typeof blogPostAdminSchema>;

export const blogPostInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9-]*$/, "Use lower-case letters, numbers and hyphens")
    .optional(),
  title: z.string().trim().min(5, "Enter the post title").max(180),
  excerpt: z.string().trim().min(10, "Write a short excerpt").max(400),
  content: z.string().trim().min(50, "Write the post body").max(80_000),
  coverImage: z.string().trim().min(1, "Add a cover image").max(600),
  author: z.string().trim().min(2).max(80),
  category: z.string().trim().min(1).max(60).default("Buying Guide"),
  readMinutes: z.coerce.number().int().min(1).max(120).default(5),
  isPublished: z.boolean().default(false),
  publishedAt: optionalDateInput,
  seoTitle: nullableText(120),
  seoDescription: nullableText(320)
});

export type BlogPostInput = z.infer<typeof blogPostInputSchema>;

export const blogPostUpdateSchema = blogPostInputSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: "Provide at least one field to update" }
);

export type BlogPostUpdateInput = z.infer<typeof blogPostUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Reordering                                                                 */
/* -------------------------------------------------------------------------- */

export const reorderSchema = z.object({
  ids: z.array(idSchema).min(1, "Send at least one item").max(200)
});

export type ReorderInput = z.infer<typeof reorderSchema>;

/* -------------------------------------------------------------------------- */
/* Site settings                                                              */
/* -------------------------------------------------------------------------- */

export const socialsSchema = z.object({
  instagram: z.string().trim().max(300).default(""),
  facebook: z.string().trim().max(300).default(""),
  youtube: z.string().trim().max(300).default(""),
  linkedin: z.string().trim().max(300).default(""),
  x: z.string().trim().max(300).default("")
});

export type Socials = z.infer<typeof socialsSchema>;

export const dealershipSettingsSchema = z.object({
  name: z.string().trim().min(1, "Enter the dealership name").max(120),
  logoUrl: z.string().trim().max(600).default(""),
  phone: z.string().trim().min(6, "Enter a phone number").max(30),
  whatsapp: z.string().trim().min(6, "Enter the WhatsApp number").max(30),
  email: z.string().trim().email("Enter a valid email").max(200),
  address: z.string().trim().max(300).default(""),
  openingHours: z.string().trim().max(200).default(""),
  socials: socialsSchema
});

export type DealershipSettings = z.infer<typeof dealershipSettingsSchema>;

export const trustStatSchema = z.object({
  label: z.string().trim().min(1, "Add a label").max(60),
  value: z.string().trim().min(1, "Add a value").max(30),
  suffix: z.string().trim().max(30).default("")
});

export type TrustStat = z.infer<typeof trustStatSchema>;

export const siteSettingsSchema = z.object({
  dealership: dealershipSettingsSchema,
  trustStats: z.array(trustStatSchema).max(8),
  showSoldCars: z.boolean(),
  /** Google review links shown beside the public reviews block (empty hides them). */
  googleReviewsUrl: z.string().trim().max(600).default(""),
  googleWriteReviewUrl: z.string().trim().max(600).default(""),
  googleRating: z.number().min(0).max(5).nullable().default(null),
  googleReviewCount: z.number().int().nonnegative().nullable().default(null),
  showReviews: z.boolean().default(true)
});

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export const siteSettingsUpdateSchema = z
  .object({
    dealership: dealershipSettingsSchema.partial().optional(),
    trustStats: z.array(trustStatSchema).max(8).optional(),
    showSoldCars: z.boolean().optional(),
    googleReviewsUrl: z.string().trim().max(600).optional(),
    googleWriteReviewUrl: z.string().trim().max(600).optional(),
    googleRating: z.number().min(0).max(5).nullable().optional(),
    googleReviewCount: z.number().int().nonnegative().nullable().optional(),
    showReviews: z.boolean().optional()
  })
  .refine(
    (value) =>
      value.dealership !== undefined ||
      value.trustStats !== undefined ||
      value.showSoldCars !== undefined ||
      value.googleReviewsUrl !== undefined ||
      value.googleWriteReviewUrl !== undefined ||
      value.googleRating !== undefined ||
      value.googleReviewCount !== undefined ||
      value.showReviews !== undefined,
    { message: "Provide at least one setting to update" }
  );

export type SiteSettingsUpdate = z.infer<typeof siteSettingsUpdateSchema>;

/* -------------------------------------------------------------------------- */
/* Content uploads                                                            */
/* -------------------------------------------------------------------------- */

export const contentUploadResponseSchema = z.object({
  url: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive().nullable()
});

export type ContentUploadResponse = z.infer<typeof contentUploadResponseSchema>;

/* -------------------------------------------------------------------------- */
/* Public content                                                             */
/* -------------------------------------------------------------------------- */

export const publicBannerSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  imageUrl: z.string(),
  linkUrl: z.string().nullable(),
  placement: z.enum(BANNER_PLACEMENTS),
  order: z.number().int().nonnegative()
});

export type PublicBanner = z.infer<typeof publicBannerSchema>;

export const publicTestimonialSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  rating: z.number().int().min(1).max(5),
  quote: z.string(),
  carName: z.string().nullable(),
  order: z.number().int().nonnegative()
});

export type PublicTestimonial = z.infer<typeof publicTestimonialSchema>;

export const publicFaqSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  category: z.string(),
  order: z.number().int().nonnegative()
});

export type PublicFaq = z.infer<typeof publicFaqSchema>;

export const publicBlogListItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  coverImage: z.string(),
  author: z.string(),
  category: z.string(),
  readMinutes: z.number().int().nonnegative(),
  publishedAt: isoDateSchema.nullable()
});

export type PublicBlogListItem = z.infer<typeof publicBlogListItemSchema>;

export const publicBlogPostSchema = publicBlogListItemSchema.extend({
  content: z.string(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  updatedAt: isoDateSchema
});

export type PublicBlogPost = z.infer<typeof publicBlogPostSchema>;

export const publicContentSchema = z.object({
  settings: siteSettingsSchema,
  showrooms: z.array(showroomPublicSchema),
  banners: z.array(publicBannerSchema),
  testimonials: z.array(publicTestimonialSchema),
  faqs: z.array(publicFaqSchema),
  posts: z.array(publicBlogListItemSchema)
});

export type PublicContent = z.infer<typeof publicContentSchema>;

/* -------------------------------------------------------------------------- */
/* Public home payload (GET /api/home)                                        */
/* -------------------------------------------------------------------------- */

export const publicHomeStatsSchema = z.object({
  /** Cars a visitor can currently see (excludes DRAFT; SOLD only when shown). */
  totalVehicles: z.number().int().nonnegative(),
  available: z.number().int().nonnegative(),
  reserved: z.number().int().nonnegative(),
  comingSoon: z.number().int().nonnegative(),
  sold: z.number().int().nonnegative(),
  brands: z.number().int().nonnegative(),
  showrooms: z.number().int().nonnegative()
});

export type PublicHomeStats = z.infer<typeof publicHomeStatsSchema>;

export const publicHomeSchema = z.object({
  settings: siteSettingsSchema,
  banners: z.array(publicBannerSchema),
  featured: z.array(carPublicListItemSchema),
  latest: z.array(carPublicListItemSchema),
  comingSoon: z.array(carPublicListItemSchema),
  categories: z.array(
    z.object({ bodyType: z.enum(BODY_TYPES), count: z.number().int().nonnegative() })
  ),
  brands: z.array(z.object({ make: z.string(), count: z.number().int().nonnegative() })),
  stats: publicHomeStatsSchema,
  testimonials: z.array(publicTestimonialSchema),
  showrooms: z.array(showroomPublicSchema),
  faqs: z.array(publicFaqSchema)
});

export type PublicHome = z.infer<typeof publicHomeSchema>;
