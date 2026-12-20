import { Router, type Request } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  clientAdminSchema,
  clientInputSchema,
  clientUpdateSchema,
  contentUploadResponseSchema,
  founderAdminSchema,
  founderInputSchema,
  founderUpdateSchema,
  googleSyncResponseSchema,
  reorderSchema,
  reviewAdminSchema,
  reviewInputSchema,
  reviewUpdateSchema,
  siteContentSchema,
  siteContentUpdateSchema,
  successSchema,
  type ClientAdmin,
  type ClientInput,
  type ClientUpdateInput,
  type FounderAdmin,
  type FounderInput,
  type FounderUpdateInput,
  type GoogleSyncResponse,
  type ReorderInput,
  type ReviewAdmin,
  type ReviewInput,
  type ReviewUpdateInput,
  type SiteContentUpdate
} from "@rcbmotors/shared";
import { env } from "../../env.js";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  readJsonSetting,
  readSettings,
  readSiteContent,
  writeJsonSetting,
  writeSettings,
  writeSiteContent
} from "../../lib/settings.js";
import { logoImageUpload, processLogoImage, removeStoredFile } from "../../lib/uploads.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { clearSessionCookie } from "../../lib/auth.js";

export const adminProfileRouter = Router();

const canEdit = requireRole("OWNER");
const ownerOnly = requireRole("OWNER");

/**
 * POST /api/admin/logout-all-devices
 * Increments the user's tokenVersion, invalidating all existing sessions.
 * The current session is also cleared.
 */
adminProfileRouter.post(
  "/logout-all-devices",
  requireRole("OWNER"),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    await prisma.user.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } }
    });

    await writeAuditLog({
      userId: user.id,
      action: "LOGOUT_ALL_DEVICES",
      entity: "User",
      entityId: user.id,
      ip: requestIp(req)
    });

    clearSessionCookie(res);
    res.json({ data: { success: true } });
  })
);
const GOOGLE_SYNC_CACHE_KEY = "googleReviewsSyncedAt";
const GOOGLE_SYNC_CACHE_MS = 24 * 60 * 60 * 1000;
// Places API (New) Place Details — see docs/API.md. Field mask per Google docs.
const GOOGLE_PLACES_FIELDS = "rating,userRatingCount,reviews";

function actor(req: Request) {
  if (!req.user) throw AppError.unauthorized("Sign in to continue.");
  return req.user;
}

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw AppError.badRequest(`Missing ${name}.`);
  return value;
}

function serializeFounder(founder: {
  id: string;
  name: string;
  role: string;
  tagline: string;
  headline: string;
  bio: string[];
  stats: Prisma.JsonValue;
  quote: string;
  quoteAttribution: string;
  phone: string | null;
  photoUrl: string | null;
  position: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}): FounderAdmin {
  return founderAdminSchema.parse({
    ...founder,
    stats: founder.stats,
    createdAt: founder.createdAt.toISOString(),
    updatedAt: founder.updatedAt.toISOString()
  });
}

function serializeClient(client: {
  id: string;
  name: string;
  logoUrl: string | null;
  position: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}): ClientAdmin {
  return clientAdminSchema.parse({
    ...client,
    createdAt: client.createdAt.toISOString(),
    updatedAt: client.updatedAt.toISOString()
  });
}

function serializeReview(review: {
  id: string;
  authorName: string;
  rating: number;
  text: string;
  reviewDate: string;
  source: "GOOGLE" | "MANUAL";
  googleReviewId: string | null;
  visible: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}): ReviewAdmin {
  return reviewAdminSchema.parse({
    ...review,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString()
  });
}

/* -------------------------------------------------------------------------- */
/* Founders                                                                   */
/* -------------------------------------------------------------------------- */

adminProfileRouter.get(
  "/founders",
  asyncHandler(async (_req, res) => {
    const founders = await prisma.founder.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    res.json({ data: founders.map(serializeFounder) });
  })
);

adminProfileRouter.post(
  "/founders",
  canEdit,
  validate({ body: founderInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as FounderInput;
    const created = await prisma.founder.create({
      data: {
        name: input.name,
        role: input.role,
        tagline: input.tagline,
        headline: input.headline,
        bio: input.bio,
        stats: input.stats as unknown as Prisma.InputJsonValue,
        quote: input.quote,
        quoteAttribution: input.quoteAttribution,
        phone: input.phone ?? null,
        photoUrl: input.photoUrl ?? null,
        position: input.position,
        active: input.active
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Founder",
      entityId: created.id,
      after: { name: created.name, role: created.role, active: created.active },
      ip: requestIp(req)
    });
    res.status(201).json({ data: serializeFounder(created) });
  })
);

adminProfileRouter.patch(
  "/founders/reorder",
  canEdit,
  validate({ body: reorderSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const { ids } = req.body as ReorderInput;
    await prisma.$transaction(
      ids.map((id, index) => prisma.founder.update({ where: { id }, data: { position: index } }))
    );
    await writeAuditLog({
      userId: user.id,
      action: "REORDER",
      entity: "Founder",
      after: { ids },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

adminProfileRouter.patch(
  "/founders/:id",
  canEdit,
  validate({ body: founderUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as FounderUpdateInput;
    const current = await prisma.founder.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That founder was not found.");
    const updated = await prisma.founder.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
        ...(input.headline !== undefined ? { headline: input.headline } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.stats !== undefined
          ? { stats: input.stats as unknown as Prisma.InputJsonValue }
          : {}),
        ...(input.quote !== undefined ? { quote: input.quote } : {}),
        ...(input.quoteAttribution !== undefined
          ? { quoteAttribution: input.quoteAttribution }
          : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.active !== undefined ? { active: input.active } : {})
      }
    });
    if (
      input.photoUrl !== undefined &&
      input.photoUrl !== current.photoUrl &&
      current.photoUrl
    ) {
      await removeStoredFile(current.photoUrl);
    }
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Founder",
      entityId: id,
      before: { name: current.name, active: current.active, position: current.position },
      after: { name: updated.name, active: updated.active, position: updated.position },
      ip: requestIp(req)
    });
    res.json({ data: serializeFounder(updated) });
  })
);

adminProfileRouter.delete(
  "/founders/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.founder.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That founder was not found.");
    await prisma.founder.delete({ where: { id } });
    if (current.photoUrl) await removeStoredFile(current.photoUrl);
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Founder",
      entityId: id,
      before: { name: current.name },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

/* -------------------------------------------------------------------------- */
/* Clients                                                                    */
/* -------------------------------------------------------------------------- */

adminProfileRouter.get(
  "/clients",
  asyncHandler(async (_req, res) => {
    const clients = await prisma.client.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    res.json({ data: clients.map(serializeClient) });
  })
);

/** Logo upload: PNG/JPG/WebP/SVG-safe via sharp (rasterised), max 2 MB. */
adminProfileRouter.post(
  "/clients/logo-upload",
  canEdit,
  logoImageUpload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw AppError.badRequest("Choose a logo to upload.");
    const stored = await processLogoImage(req.file.buffer, req.file.originalname);
    res.status(201).json({ data: contentUploadResponseSchema.parse(stored) });
  })
);

adminProfileRouter.post(
  "/clients",
  canEdit,
  validate({ body: clientInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as ClientInput;
    const created = await prisma.client.create({
      data: {
        name: input.name,
        logoUrl: input.logoUrl ?? null,
        position: input.position,
        active: input.active
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Client",
      entityId: created.id,
      after: { name: created.name, active: created.active },
      ip: requestIp(req)
    });
    res.status(201).json({ data: serializeClient(created) });
  })
);

adminProfileRouter.patch(
  "/clients/reorder",
  canEdit,
  validate({ body: reorderSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const { ids } = req.body as ReorderInput;
    await prisma.$transaction(
      ids.map((id, index) => prisma.client.update({ where: { id }, data: { position: index } }))
    );
    await writeAuditLog({
      userId: user.id,
      action: "REORDER",
      entity: "Client",
      after: { ids },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

adminProfileRouter.patch(
  "/clients/:id",
  canEdit,
  validate({ body: clientUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as ClientUpdateInput;
    const current = await prisma.client.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That client was not found.");
    const updated = await prisma.client.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.active !== undefined ? { active: input.active } : {})
      }
    });
    if (input.logoUrl !== undefined && input.logoUrl !== current.logoUrl && current.logoUrl) {
      await removeStoredFile(current.logoUrl);
    }
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Client",
      entityId: id,
      before: { name: current.name, active: current.active, position: current.position },
      after: { name: updated.name, active: updated.active, position: updated.position },
      ip: requestIp(req)
    });
    res.json({ data: serializeClient(updated) });
  })
);

adminProfileRouter.delete(
  "/clients/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.client.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That client was not found.");
    await prisma.client.delete({ where: { id } });
    if (current.logoUrl) await removeStoredFile(current.logoUrl);
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Client",
      entityId: id,
      before: { name: current.name },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

/* -------------------------------------------------------------------------- */
/* Reviews                                                                    */
/* -------------------------------------------------------------------------- */

adminProfileRouter.get(
  "/reviews",
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "asc" }]
    });
    res.json({ data: reviews.map(serializeReview) });
  })
);

adminProfileRouter.post(
  "/reviews",
  canEdit,
  validate({ body: reviewInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as ReviewInput;
    const created = await prisma.review.create({
      data: {
        authorName: input.authorName,
        rating: input.rating,
        text: input.text,
        reviewDate: input.reviewDate,
        source: "MANUAL",
        googleReviewId: null,
        visible: input.visible,
        position: input.position
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Review",
      entityId: created.id,
      after: { authorName: created.authorName, rating: created.rating },
      ip: requestIp(req)
    });
    res.status(201).json({ data: serializeReview(created) });
  })
);

adminProfileRouter.patch(
  "/reviews/reorder",
  canEdit,
  validate({ body: reorderSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const { ids } = req.body as ReorderInput;
    await prisma.$transaction(
      ids.map((id, index) => prisma.review.update({ where: { id }, data: { position: index } }))
    );
    await writeAuditLog({
      userId: user.id,
      action: "REORDER",
      entity: "Review",
      after: { ids },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

adminProfileRouter.patch(
  "/reviews/:id",
  canEdit,
  validate({ body: reviewUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as ReviewUpdateInput;
    const current = await prisma.review.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That review was not found.");
    const updated = await prisma.review.update({
      where: { id },
      data: {
        ...(input.authorName !== undefined ? { authorName: input.authorName } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.text !== undefined ? { text: input.text } : {}),
        ...(input.reviewDate !== undefined ? { reviewDate: input.reviewDate } : {}),
        ...(input.visible !== undefined ? { visible: input.visible } : {}),
        ...(input.position !== undefined ? { position: input.position } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Review",
      entityId: id,
      before: { authorName: current.authorName, visible: current.visible },
      after: { authorName: updated.authorName, visible: updated.visible },
      ip: requestIp(req)
    });
    res.json({ data: serializeReview(updated) });
  })
);

adminProfileRouter.delete(
  "/reviews/:id",
  ownerOnly,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.review.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That review was not found.");
    await prisma.review.delete({ where: { id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Review",
      entityId: id,
      before: { authorName: current.authorName },
      ip: requestIp(req)
    });
    res.json({ data: successSchema.parse({ success: true }) });
  })
);

/* -------------------------------------------------------------------------- */
/* Google review sync (owner only, cached for 24 hours)                       */
/* -------------------------------------------------------------------------- */

const googlePlaceDetailsSchema = z.object({
  rating: z.number().optional(),
  userRatingCount: z.number().int().nonnegative().optional(),
  reviews: z
    .array(
      z.object({
        name: z.string().optional(),
        rating: z.number().optional(),
        text: z.object({ text: z.string().optional() }).passthrough().optional(),
        originalText: z.object({ text: z.string().optional() }).passthrough().optional(),
        relativePublishTimeDescription: z.string().optional(),
        authorAttribution: z
          .object({ displayName: z.string().optional() })
          .passthrough()
          .optional()
      })
    )
    .optional()
});

adminProfileRouter.post(
  "/reviews/sync-google",
  ownerOnly,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const apiKey = env.GOOGLE_PLACES_API_KEY;
    const placeId = env.GOOGLE_PLACE_ID;
    if (!apiKey || !placeId) {
      throw AppError.serviceUnavailable(
        "Google review sync is not configured. Set GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID in the server environment."
      );
    }

    const settings = await readSettings();
    const lastSyncedRaw = await readJsonSetting(GOOGLE_SYNC_CACHE_KEY);
    const lastSyncedAt = typeof lastSyncedRaw === "string" ? lastSyncedRaw : null;
    const lastSyncedMs = lastSyncedAt ? Date.parse(lastSyncedAt) : Number.NaN;
    if (
      Number.isFinite(lastSyncedMs) &&
      Date.now() - lastSyncedMs >= 0 &&
      Date.now() - lastSyncedMs < GOOGLE_SYNC_CACHE_MS
    ) {
      const cached: GoogleSyncResponse = {
        synced: 0,
        cached: true,
        rating: settings.googleRating,
        userRatingCount: settings.googleReviewCount,
        googleReviewCount: settings.googleReviewCount,
        lastSyncedAt
      };
      res.json({ data: googleSyncResponseSchema.parse(cached) });
      return;
    }

    let place: z.infer<typeof googlePlaceDetailsSchema>;
    try {
      const response = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
        {
          headers: {
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": GOOGLE_PLACES_FIELDS,
            Accept: "application/json"
          },
          signal: AbortSignal.timeout(10_000)
        }
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new AppError(
          502,
          "BAD_GATEWAY",
          `Google Places request failed (${response.status}).${body?.error?.message ? ` ${body.error.message}` : ""}`
        );
      }
      place = googlePlaceDetailsSchema.parse(await response.json());
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        502,
        "BAD_GATEWAY",
        "Google Places request failed. Check the API key and place ID, then try again."
      );
    }

    const incoming = place.reviews ?? [];
    let synced = 0;
    for (const [index, review] of incoming.entries()) {
      const googleReviewId = review.name?.trim() ? review.name : null;
      if (!googleReviewId) continue;
      const text = review.text?.text ?? review.originalText?.text ?? "";
      const authorName = review.authorAttribution?.displayName?.trim() || "Google reviewer";
      const rating = Math.min(5, Math.max(1, Math.round(review.rating ?? 5)));
      const data = {
        authorName,
        rating,
        text,
        reviewDate: review.relativePublishTimeDescription ?? "",
        source: "GOOGLE" as const,
        googleReviewId
      };
      await prisma.review.upsert({
        where: { googleReviewId },
        create: { ...data, visible: true, position: index },
        update: {
          authorName: data.authorName,
          rating: data.rating,
          text: data.text,
          reviewDate: data.reviewDate,
          source: data.source
        }
      });
      synced += 1;
    }

    const rating = typeof place.rating === "number" ? place.rating : null;
    const userRatingCount =
      typeof place.userRatingCount === "number" ? place.userRatingCount : null;
    await writeSettings({ googleRating: rating, googleReviewCount: userRatingCount });
    const syncedAt = new Date().toISOString();
    await writeJsonSetting(GOOGLE_SYNC_CACHE_KEY, syncedAt);

    await writeAuditLog({
      userId: user.id,
      action: "SYNC_GOOGLE_REVIEWS",
      entity: "Review",
      after: { synced, rating, userRatingCount },
      ip: requestIp(req)
    });

    const payload: GoogleSyncResponse = {
      synced,
      cached: false,
      rating,
      userRatingCount,
      googleReviewCount: userRatingCount,
      lastSyncedAt: syncedAt
    };
    res.json({ data: googleSyncResponseSchema.parse(payload) });
  })
);

/* -------------------------------------------------------------------------- */
/* Site content (about + clients page text)                                   */
/* -------------------------------------------------------------------------- */

adminProfileRouter.get(
  "/site-content",
  asyncHandler(async (_req, res) => {
    res.json({ data: siteContentSchema.parse(await readSiteContent()) });
  })
);

adminProfileRouter.patch(
  "/site-content",
  canEdit,
  validate({ body: siteContentUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as SiteContentUpdate;
    const updated = await writeSiteContent(input);
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "SiteContent",
      after: {
        keys: [
          ...(input.about !== undefined ? ["about"] : []),
          ...(input.clients !== undefined ? ["clients"] : [])
        ]
      },
      ip: requestIp(req)
    });
    res.json({ data: siteContentSchema.parse(updated) });
  })
);
