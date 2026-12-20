import { Router } from "express";
import { APP_VERSION } from "../env.js";
import { asyncHandler } from "../lib/async-handler.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export const healthRouter = Router();

healthRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      throw AppError.serviceUnavailable("Database is not reachable.");
    }

    res.json({
      data: {
        status: "ok",
        database: "up",
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        version: APP_VERSION
      }
    });
  })
);
