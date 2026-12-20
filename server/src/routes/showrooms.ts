import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { prisma } from "../lib/prisma.js";

export const showroomsRouter = Router();

showroomsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const showrooms = await prisma.showroom.findMany({
      where: { isActive: true },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        addressLine1: true,
        addressLine2: true,
        city: true,
        state: true,
        pincode: true,
        phone: true,
        email: true,
        mapUrl: true,
        openingHours: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    });

    res.json({
      data: showrooms.map((showroom) => ({
        ...showroom,
        createdAt: showroom.createdAt.toISOString(),
        updatedAt: showroom.updatedAt.toISOString()
      }))
    });
  })
);
