import { z } from "zod";
import { isoDateSchema } from "./common.js";
import { CAR_STATUSES } from "./enums.js";

export const PAGE_SEO_PATHS = [
  "/",
  "/collection",
  "/sell-your-car",
  "/bespoke-sourcing",
  "/about",
  "/our-founders",
  "/clients",
  "/contact",
  "/compare",
  "/wishlist",
  "/finance",
  "/book-test-drive",
  "/coming-soon",
  "/sold-cars",
  "/showrooms",
  "/faq",
  "/blog",
  "/privacy",
  "/terms"
] as const;
export type PageSeoPath = (typeof PAGE_SEO_PATHS)[number];

export const PAGE_SEO_LABELS: Record<PageSeoPath, string> = {
  "/": "Home",
  "/collection": "Cars",
  "/sell-your-car": "Sell Your Car",
  "/bespoke-sourcing": "Bespoke Sourcing",
  "/about": "About",
  "/our-founders": "Our Founders",
  "/clients": "Our Clients",
  "/contact": "Contact",
  "/compare": "Compare",
  "/wishlist": "Wishlist",
  "/finance": "Finance",
  "/book-test-drive": "Book a Test Drive",
  "/coming-soon": "Coming Soon",
  "/sold-cars": "Sold Cars",
  "/showrooms": "Showrooms",
  "/faq": "FAQ",
  "/blog": "Blog",
  "/privacy": "Privacy Policy",
  "/terms": "Terms of Use"
};

export const DEFAULT_PAGE_SEO: Record<
  PageSeoPath,
  { title: string; description: string }
> = {
  "/": {
    title: "RCB Motors — Curated Luxury Automobiles",
    description:
      "A small, deliberate collection of inspected pre-owned luxury automobiles, presented with full history and transparent pricing."
  },
  "/collection": {
    title: "Current Stock | RCB Motors",
    description:
      "Browse the current RCB Motors collection of pre-owned luxury automobiles, each inspected and documented before it reaches the floor."
  },
  "/sell-your-car": {
    title: "Sell Your Car | RCB Motors",
    description:
      "Sell or part-exchange your luxury car with RCB Motors. A clear valuation, an inspection and a straightforward transfer."
  },
  "/bespoke-sourcing": {
    title: "Bespoke Sourcing | RCB Motors",
    description:
      "Tell RCB Motors what you are looking for. We source specific specifications and colours from trusted owners and dealers."
  },
  "/about": {
    title: "About RCB Motors — Curated Luxury Automobiles",
    description:
      "Meet the people and principles behind RCB Motors, a quiet, considered way to buy a pre-owned luxury automobile."
  },
  "/our-founders": {
    title: "Our Founders | RCB Motors",
    description:
      "Meet the founders of RCB Motors — the people behind our curated pre-owned luxury cars in Mumbai."
  },
  "/clients": {
    title: "Our Clients | RCB Motors",
    description:
      "RCB Motors is proud to be the preferred choice for India's leading automotive brands, banks, studios and corporate houses."
  },
  "/contact": {
    title: "Contact RCB Motors",
    description:
      "Call, message or visit RCB Motors. Book a private viewing and speak to the team about a car in the collection."
  },
  "/compare": {
    title: "Compare Cars | RCB Motors",
    description:
      "Compare up to three RCB Motors cars side by side — price, mileage, fuel, transmission and the details that differ, with a shareable link."
  },
  "/wishlist": {
    title: "Your Wishlist | RCB Motors",
    description:
      "The cars you have saved on this device, in one place. Tap the heart on any car in the collection to keep it here."
  },
  "/finance": {
    title: "Finance Calculator | RCB Motors",
    description:
      "Work out an indicative monthly EMI from price, down payment, interest rate and tenure before you visit. Subject to lender approval."
  },
  "/book-test-drive": {
    title: "Book a Test Drive | RCB Motors",
    description:
      "Book a test drive at a showroom or at home. Choose a car, a date and a time slot and our team will confirm your visit."
  },
  "/coming-soon": {
    title: "Coming Soon | RCB Motors",
    description:
      "Cars being inspected and prepared for the RCB Motors collection. Register your interest and we will tell you when one is ready."
  },
  "/sold-cars": {
    title: "Sold Cars Archive | RCB Motors",
    description:
      "A record of cars that have found their homes through RCB Motors. Tell us what you are looking for and we will source something similar."
  },
  "/showrooms": {
    title: "Our Showrooms | RCB Motors",
    description:
      "Visit RCB Motors in Andheri West, Mumbai. Address, opening hours, map and directions to our showroom."
  },
  "/faq": {
    title: "Frequently Asked Questions | RCB Motors",
    description:
      "Answers about inspection, buying, finance, paperwork, warranty and delivery from the RCB Motors team."
  },
  "/blog": {
    title: "Journal | RCB Motors",
    description:
      "Notes from the showroom floor: buying guides, inspection explainers and honest notes on living with a pre-owned luxury car."
  },
  "/privacy": {
    title: "Privacy Policy | RCB Motors",
    description:
      "How RCB Motors handles the details you share through enquiries, test-drive bookings and sell requests."
  },
  "/terms": {
    title: "Terms of Use | RCB Motors",
    description:
      "The terms that apply to browsing the RCB Motors collection, booking a test drive and requesting a valuation."
  }
};

export const pageSeoAdminSchema = z.object({
  id: z.string(),
  path: z.string(),
  title: z.string(),
  description: z.string(),
  ogImage: z.string().nullable(),
  updatedAt: isoDateSchema
});

export type PageSeoAdmin = z.infer<typeof pageSeoAdminSchema>;

export const pageSeoUpdateSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(320).optional(),
    ogImage: z
      .preprocess(
        (value) => (value === "" || value === undefined ? null : value),
        z.string().trim().max(600).nullable()
      )
      .optional()
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.description !== undefined ||
      value.ogImage !== undefined,
    { message: "Provide at least one field to update" }
  );

export type PageSeoUpdateInput = z.infer<typeof pageSeoUpdateSchema>;

export const carSeoAdminSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  title: z.string(),
  slug: z.string(),
  status: z.enum(CAR_STATUSES),
  seoTitle: z.string(),
  seoDescription: z.string(),
  ogImage: z.string().nullable(),
  coverImage: z.string().nullable(),
  updatedAt: isoDateSchema
});

export type CarSeoAdmin = z.infer<typeof carSeoAdminSchema>;

export const carSeoUpdateSchema = z
  .object({
    seoTitle: z.string().trim().max(120).optional(),
    seoDescription: z.string().trim().max(320).optional(),
    slug: z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case words separated by hyphens")
      .optional(),
    ogImage: z
      .preprocess(
        (value) => (value === "" || value === undefined ? null : value),
        z.string().trim().max(600).nullable()
      )
      .optional()
  })
  .refine(
    (value) =>
      value.seoTitle !== undefined ||
      value.seoDescription !== undefined ||
      value.slug !== undefined ||
      value.ogImage !== undefined,
    { message: "Provide at least one field to update" }
  );

export type CarSeoUpdateInput = z.infer<typeof carSeoUpdateSchema>;

/** Page SEO returned to the public site, with database values merged over defaults. */
export const publicPageSeoListSchema = z.array(
  z.object({
    path: z.string(),
    title: z.string(),
    description: z.string(),
    ogImage: z.string().nullable()
  })
);

export type PublicPageSeo = z.infer<typeof publicPageSeoListSchema>;
