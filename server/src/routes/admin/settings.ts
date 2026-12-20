import { Router, type Request } from "express";
import {
  siteSettingsSchema,
  siteSettingsUpdateSchema,
  type SiteSettingsUpdate
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { readSettings, writeSettings } from "../../lib/settings.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminSettingsRouter = Router();

const canEdit = requireRole("OWNER");

function actor(req: Request) {
  if (!req.user) throw AppError.unauthorized("Sign in to continue.");
  return req.user;
}

adminSettingsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ data: siteSettingsSchema.parse(await readSettings()) });
  })
);

adminSettingsRouter.patch(
  "/",
  canEdit,
  validate({ body: siteSettingsUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as SiteSettingsUpdate;
    const settings = await writeSettings(input);
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "SiteSetting",
      after: {
        keys: [
          ...(input.dealership !== undefined ? ["dealership"] : []),
          ...(input.trustStats !== undefined ? ["trustStats"] : []),
          ...(input.showSoldCars !== undefined ? ["showSoldCars"] : []),
          ...(input.googleReviewsUrl !== undefined ? ["googleReviewsUrl"] : []),
          ...(input.googleWriteReviewUrl !== undefined ? ["googleWriteReviewUrl"] : []),
          ...(input.googleRating !== undefined ? ["googleRating"] : []),
          ...(input.googleReviewCount !== undefined ? ["googleReviewCount"] : []),
          ...(input.showReviews !== undefined ? ["showReviews"] : [])
        ]
      },
      ip: requestIp(req)
    });
    res.json({ data: settings });
  })
);
