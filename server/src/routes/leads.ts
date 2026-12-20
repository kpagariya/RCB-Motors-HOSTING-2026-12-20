import { Router, type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import {
  enquiryCreateSchema,
  notifyCreateSchema,
  sellLeadCreateSchema,
  testDriveCreateSchema,
  type EnquiryCreateInput,
  type NotifyCreateInput,
  type TestDriveCreateInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { processSellLeadImage, removeStoredFile, sellLeadPhotoUpload } from "../lib/uploads.js";
import { validate } from "../middleware/validate.js";

export const leadsRouter = Router();

const formLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many submissions from this network. Please try again shortly."
      }
    });
  }
});

async function assertCar(carId: string | undefined): Promise<string | null> {
  if (!carId) return null;
  const car = await prisma.car.findUnique({
    where: { id: carId },
    select: { id: true, status: true }
  });
  if (!car || car.status === "DRAFT") {
    throw AppError.badRequest("Choose a vehicle from the current collection.");
  }
  return car.id;
}

leadsRouter.post(
  "/enquiries",
  formLimiter,
  validate({ body: enquiryCreateSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as EnquiryCreateInput;
    // Honeypot: a filled hidden field means a bot. Pretend success, store nothing.
    if (input.website && input.website.trim().length > 0) {
      res.status(201).json({ data: { id: "dropped", success: true } });
      return;
    }
    // Minimum time to submit: require at least 3 seconds between form load and submit.
    if (input.formLoadedAt !== undefined) {
      const elapsed = Date.now() - input.formLoadedAt;
      if (elapsed < 3000) {
        throw AppError.badRequest("Please take a moment to review before submitting.");
      }
    }
    const carId = await assertCar(input.carId);
    const message = input.preferredContactTime
      ? `${input.message}\nPreferred contact time: ${input.preferredContactTime}`
      : input.message;
    const created = await prisma.enquiry.create({
      data: {
        carId,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        message,
        source: input.source ?? (carId ? "CAR_DETAIL" : "CONTACT_PAGE")
      },
      select: { id: true }
    });
    res.status(201).json({ data: { id: created.id, success: true } });
  })
);

/** Runs the sell-lead photo multer middleware and forwards any error. */
function sellPhotos(req: Request, res: Response, next: NextFunction): void {
  sellLeadPhotoUpload.array("photos", 6)(req, res, next);
}

function numberField(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Sell requests accept JSON (photos already uploaded, referenced by URL) or
 * multipart/form-data with up to six `photos` files, which are validated,
 * re-encoded to WebP and stored before the lead is created. The text fields
 * go through the same shared schema either way.
 */
leadsRouter.post(
  "/sell-requests",
  formLimiter,
  (req, res, next) => {
    const contentType = req.headers["content-type"] ?? "";
    if (contentType.includes("multipart/form-data")) {
      sellPhotos(req, res, next);
      return;
    }
    next();
  },
  asyncHandler(async (req, res) => {
    const contentType = req.headers["content-type"] ?? "";
    const body =
      contentType.includes("multipart/form-data") && req.body && typeof req.body === "object"
        ? {
            ...(req.body as Record<string, unknown>),
            year: numberField((req.body as Record<string, unknown>).year),
            kmsDriven: numberField((req.body as Record<string, unknown>).kmsDriven),
            ownerCount: numberField((req.body as Record<string, unknown>).ownerCount),
            expectedPrice: numberField((req.body as Record<string, unknown>).expectedPrice)
          }
        : req.body;

    const input = sellLeadCreateSchema.parse(body);

    // Honeypot: a filled hidden field means a bot. Pretend success, store nothing.
    if (input.website && input.website.trim().length > 0) {
      res.status(201).json({ data: { id: "dropped", success: true } });
      return;
    }

    // Minimum time to submit: require at least 3 seconds between form load and submit.
    if (input.formLoadedAt !== undefined) {
      const elapsed = Date.now() - input.formLoadedAt;
      if (elapsed < 3000) {
        throw AppError.badRequest("Please take a moment to review before submitting.");
      }
    }

    const files = (req.files as Express.Multer.File[] | undefined) ?? [];

    const photoUrls: string[] = [...(input.photos ?? [])];
    const newUrls: string[] = [];
    try {
      for (const file of files) {
        const stored = await processSellLeadImage(file.buffer, file.originalname);
        photoUrls.push(stored.url);
        newUrls.push(stored.url);
      }
    } catch (error) {
      await Promise.all(newUrls.map((url) => removeStoredFile(url).catch(() => undefined)));
      throw error;
    }

    const created = await prisma.sellLead.create({
      data: {
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        make: input.make,
        model: input.model,
        year: input.year,
        kmsDriven: input.kmsDriven,
        ownerCount: input.ownerCount,
        expectedPrice: input.expectedPrice ?? null,
        city: input.city,
        photos: photoUrls,
        message: input.message || null
      },
      select: { id: true }
    });
    res.status(201).json({ data: { id: created.id, success: true } });
  })
);

leadsRouter.post(
  "/test-drives",
  formLimiter,
  validate({ body: testDriveCreateSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as TestDriveCreateInput;

    // Honeypot: a filled hidden field means a bot. Pretend success, store nothing.
    if (input.website && input.website.trim().length > 0) {
      res.status(201).json({ data: { id: "dropped", success: true } });
      return;
    }

    // Minimum time to submit: require at least 3 seconds between form load and submit.
    if (input.formLoadedAt !== undefined) {
      const elapsed = Date.now() - input.formLoadedAt;
      if (elapsed < 3000) {
        throw AppError.badRequest("Please take a moment to review before submitting.");
      }
    }

    const carId = await assertCar(input.carId);
    if (!carId) throw AppError.badRequest("Choose a vehicle for the test drive.");

    const preferred = new Date(`${input.preferredDate}T${input.preferredTime}:00`);
    if (Number.isNaN(preferred.getTime())) {
      throw AppError.badRequest("Enter a valid preferred date and time.");
    }

    let showroomId: string | null = null;
    if (input.showroomId) {
      const showroom = await prisma.showroom.findUnique({
        where: { id: input.showroomId },
        select: { id: true, isActive: true }
      });
      if (!showroom || !showroom.isActive) {
        throw AppError.badRequest("Choose a showroom from the current list.");
      }
      showroomId = showroom.id;
    } else if (input.visitType === "SHOWROOM") {
      throw AppError.badRequest("Choose a showroom for a showroom test drive.");
    }

    const created = await prisma.testDriveBooking.create({
      data: {
        carId,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        preferredDate: preferred,
        preferredTime: input.preferredTime,
        visitType: input.visitType,
        showroomId,
        notes: input.notes || null
      },
      select: { id: true }
    });
    res.status(201).json({ data: { id: created.id, success: true } });
  })
);

leadsRouter.post(
  "/notify-requests",
  formLimiter,
  validate({ body: notifyCreateSchema }),
  asyncHandler(async (req, res) => {
    const input = req.body as NotifyCreateInput;

    // Honeypot: a filled hidden field means a bot. Pretend success, store nothing.
    if (input.website && input.website.trim().length > 0) {
      res.status(201).json({ data: { id: "dropped", success: true } });
      return;
    }

    // Minimum time to submit: require at least 3 seconds between form load and submit.
    if (input.formLoadedAt !== undefined) {
      const elapsed = Date.now() - input.formLoadedAt;
      if (elapsed < 3000) {
        throw AppError.badRequest("Please take a moment to review before submitting.");
      }
    }

    const carId = await assertCar(input.carId);
    const created = await prisma.notifyRequest.create({
      data: {
        carId,
        name: input.name,
        email: input.email,
        phone: input.phone || null,
        message: input.message || null
      },
      select: { id: true }
    });
    res.status(201).json({ data: { id: created.id, success: true } });
  })
);
