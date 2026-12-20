import { Router } from "express";
import {
  clientPublicSchema,
  founderPublicSchema,
  reviewPublicSchema,
  siteContentSchema,
  type ClientPublic,
  type FounderPublic,
  type ReviewPublic
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { prisma } from "../lib/prisma.js";
import { readSettings, readSiteContent } from "../lib/settings.js";

export const foundersRouter = Router();
export const clientsRouter = Router();
export const reviewsRouter = Router();
export const aboutRouter = Router();

/** Public, active founders only, in display order. No admin fields are exposed. */
foundersRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const founders = await prisma.founder.findMany({
      where: { active: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    const payload: FounderPublic[] = founders.map((founder) =>
      founderPublicSchema.parse({
        id: founder.id,
        name: founder.name,
        role: founder.role,
        tagline: founder.tagline,
        headline: founder.headline,
        bio: founder.bio,
        stats: founder.stats,
        quote: founder.quote,
        quoteAttribution: founder.quoteAttribution,
        phone: founder.phone,
        photoUrl: founder.photoUrl,
        position: founder.position
      })
    );
    res.json({ data: payload });
  })
);

/** Public, active clients only. Inactive (unconfirmed) clients never appear. */
clientsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const clients = await prisma.client.findMany({
      where: { active: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    const payload: ClientPublic[] = clients.map((client) =>
      clientPublicSchema.parse({
        id: client.id,
        name: client.name,
        logoUrl: client.logoUrl,
        position: client.position
      })
    );
    res.json({ data: payload });
  })
);

/**
 * Public, visible reviews only. When the showReviews setting is off the
 * block is hidden entirely, so an empty list is returned.
 */
reviewsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const settings = await readSettings();
    if (!settings.showReviews) {
      res.json({ data: [] });
      return;
    }
    const reviews = await prisma.review.findMany({
      where: { visible: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    const payload: ReviewPublic[] = reviews.map((review) =>
      reviewPublicSchema.parse({
        id: review.id,
        authorName: review.authorName,
        rating: review.rating,
        text: review.text,
        reviewDate: review.reviewDate,
        source: review.source,
        position: review.position
      })
    );
    res.json({ data: payload });
  })
);

/** Public site content: the about-page text and the clients-page text. */
aboutRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ data: siteContentSchema.parse(await readSiteContent()) });
  })
);
