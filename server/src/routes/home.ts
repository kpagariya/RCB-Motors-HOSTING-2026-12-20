import { Router } from "express";
import { publicHomeSchema, siteSettingsSchema } from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { prisma } from "../lib/prisma.js";
import { publicListSelect, publicStatusFilter, serializePublicListItem } from "../lib/publicCars.js";
import { readSettings } from "../lib/settings.js";

export const homeRouter = Router();
export const settingsRouter = Router();

/** Public site settings (dealership contact, trust stats, sold visibility). */
settingsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ data: siteSettingsSchema.parse(await readSettings()) });
  })
);

/**
 * Everything the home page renders in one payload: live banners, featured /
 * latest / coming-soon cars, live category and brand counts, measured stats,
 * testimonials, showrooms and FAQs. No admin-only field is ever selected.
 */
homeRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const settings = await readSettings();
    const statusFilter = publicStatusFilter(settings.showSoldCars);

    const [
      featuredRows,
      latestRows,
      comingSoonRows,
      categoryGroups,
      brandGroups,
      statusGroups,
      showrooms,
      banners,
      testimonials,
      faqs
    ] = await Promise.all([
      prisma.car.findMany({
        where: { status: statusFilter, isFeatured: true },
        select: publicListSelect,
        orderBy: [{ featuredOrder: "asc" }, { createdAt: "desc" }],
        take: 8
      }),
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "RESERVED"] } },
        select: publicListSelect,
        orderBy: { createdAt: "desc" },
        take: 8
      }),
      prisma.car.findMany({
        where: { status: "COMING_SOON" },
        select: publicListSelect,
        orderBy: { createdAt: "desc" },
        take: 8
      }),
      prisma.car.groupBy({
        by: ["bodyType"],
        where: { status: statusFilter },
        _count: { _all: true },
        orderBy: { bodyType: "asc" }
      }),
      prisma.car.groupBy({
        by: ["make"],
        where: { status: statusFilter },
        _count: { _all: true },
        orderBy: { make: "asc" }
      }),
      prisma.car.groupBy({
        by: ["status"],
        where: { status: { not: "DRAFT" } },
        _count: { _all: true }
      }),
      prisma.showroom.findMany({
        where: { isActive: true },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }]
      }),
      prisma.banner.findMany({
        where: {
          isActive: true,
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }]
        },
        orderBy: [{ placement: "asc" }, { order: "asc" }, { updatedAt: "desc" }]
      }),
      prisma.testimonial.findMany({
        where: { isPublished: true },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }]
      }),
      prisma.faq.findMany({
        where: { isPublished: true },
        orderBy: [{ order: "asc" }]
      })
    ]);

    const byStatus = new Map(statusGroups.map((group) => [group.status, group._count._all]));
    const visibleTotal = [...byStatus.entries()]
      .filter(([status]) => (status === "SOLD" ? settings.showSoldCars : true))
      .reduce((sum, [, count]) => sum + count, 0);

    const payload = publicHomeSchema.parse({
      settings,
      banners: banners.map((banner) => ({
        id: banner.id,
        title: banner.title,
        subtitle: banner.subtitle,
        imageUrl: banner.imageUrl,
        linkUrl: banner.linkUrl,
        placement: banner.placement,
        order: banner.order
      })),
      featured: featuredRows.map(serializePublicListItem),
      latest: latestRows.map(serializePublicListItem),
      comingSoon: comingSoonRows.map(serializePublicListItem),
      categories: categoryGroups.map((group) => ({
        bodyType: group.bodyType,
        count: group._count._all
      })),
      brands: brandGroups.map((group) => ({ make: group.make, count: group._count._all })),
      stats: {
        totalVehicles: visibleTotal,
        available: byStatus.get("AVAILABLE") ?? 0,
        reserved: byStatus.get("RESERVED") ?? 0,
        comingSoon: byStatus.get("COMING_SOON") ?? 0,
        sold: settings.showSoldCars ? (byStatus.get("SOLD") ?? 0) : 0,
        brands: brandGroups.length,
        showrooms: showrooms.length
      },
      testimonials: testimonials.map((item) => ({
        id: item.id,
        name: item.name,
        city: item.city,
        rating: item.rating,
        quote: item.quote,
        carName: item.carName,
        order: item.order
      })),
      showrooms: showrooms.map((showroom) => ({
        ...showroom,
        createdAt: showroom.createdAt.toISOString(),
        updatedAt: showroom.updatedAt.toISOString()
      })),
      faqs: faqs.map((item) => ({
        id: item.id,
        question: item.question,
        answer: item.answer,
        category: item.category,
        order: item.order
      }))
    });

    res.json({ data: payload });
  })
);
