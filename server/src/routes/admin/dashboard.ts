import { Router } from "express";
import {
  dashboardSchema,
  type DashboardAgeingBucket,
  type DashboardAlert,
  type DashboardStockCar,
  type DashboardTopCar
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { dueFollowUpCount } from "../../lib/leads.js";
import { prisma } from "../../lib/prisma.js";

export const adminDashboardRouter = Router();

const DAY_MS = 86_400_000;

function startOfToday(now = new Date()): Date {
  const value = new Date(now);
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfMonth(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / DAY_MS));
}

function bucketFor(days: number): number {
  if (days <= 30) return 0;
  if (days <= 60) return 1;
  if (days <= 90) return 2;
  return 3;
}

adminDashboardRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const today = startOfToday(now);
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const monthStart = startOfMonth(now);
    const insuranceCutoff = new Date(now.getTime() + 30 * DAY_MS);
    const reservationCutoff = new Date(now.getTime() + 3 * DAY_MS);

    const [
      totalCars,
      available,
      reserved,
      sold,
      comingSoon,
      newEnquiriesToday,
      newEnquiriesWeek,
      inventoryAggregate,
      followUpsDue,
      stockCars,
      insuranceCars,
      reservationCars,
      recentEnquiries,
      mostEnquiredGroups,
      mostViewedRows
    ] = await Promise.all([
      prisma.car.count(),
      prisma.car.count({ where: { status: "AVAILABLE" } }),
      prisma.car.count({ where: { status: "RESERVED" } }),
      prisma.car.count({ where: { status: "SOLD" } }),
      prisma.car.count({ where: { status: "COMING_SOON" } }),
      prisma.enquiry.count({ where: { createdAt: { gte: today } } }),
      prisma.enquiry.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.car.aggregate({ where: { status: "AVAILABLE" }, _sum: { price: true } }),
      dueFollowUpCount(),
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "RESERVED", "COMING_SOON"] } },
        select: {
          id: true,
          stockId: true,
          title: true,
          slug: true,
          status: true,
          price: true,
          purchaseDate: true,
          createdAt: true
        }
      }),
      prisma.car.findMany({
        where: {
          status: { not: "SOLD" },
          insuranceValidTill: { gte: today, lte: insuranceCutoff }
        },
        select: {
          id: true,
          stockId: true,
          title: true,
          slug: true,
          price: true,
          insuranceValidTill: true
        },
        orderBy: { insuranceValidTill: "asc" }
      }),
      prisma.car.findMany({
        where: {
          status: "RESERVED",
          reservedUntil: { not: null, lte: reservationCutoff }
        },
        select: {
          id: true,
          stockId: true,
          title: true,
          slug: true,
          price: true,
          reservedUntil: true
        },
        orderBy: { reservedUntil: "asc" }
      }),
      prisma.enquiry.findMany({
        where: { createdAt: { gte: new Date(today.getTime() - 13 * DAY_MS) } },
        select: { createdAt: true }
      }),
      prisma.enquiry.groupBy({
        by: ["carId"],
        where: { carId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { carId: "desc" } },
        take: 5
      }),
      prisma.car.findMany({
        where: { viewCount: { gt: 0 } },
        select: { id: true, stockId: true, title: true, slug: true, viewCount: true },
        orderBy: { viewCount: "desc" },
        take: 5
      })
    ]);

    const stock: DashboardStockCar[] = stockCars
      .map((car) => {
        const from = car.purchaseDate ?? car.createdAt;
        return {
          id: car.id,
          stockId: car.stockId,
          title: car.title,
          slug: car.slug,
          status: car.status,
          price: car.price,
          daysInStock: daysBetween(from, now),
          listedAt: car.createdAt.toISOString()
        };
      })
      .sort((a, b) => b.daysInStock - a.daysInStock);

    const bucketLabels = ["0–30 days", "31–60 days", "61–90 days", "90+ days"];
    const buckets: DashboardAgeingBucket[] = bucketLabels.map((label, index) => ({
      label,
      minDays: index === 0 ? 0 : index === 1 ? 31 : index === 2 ? 61 : 91,
      maxDays: index === 0 ? 30 : index === 1 ? 60 : index === 2 ? 90 : null,
      count: stock.filter((car) => bucketFor(car.daysInStock) === index).length,
      value: stock
        .filter((car) => bucketFor(car.daysInStock) === index)
        .reduce((sum, car) => sum + car.price, 0)
    }));

    const alertsInsurance: DashboardAlert[] = insuranceCars.map((car) => ({
      id: car.id,
      stockId: car.stockId,
      title: car.title,
      slug: car.slug,
      price: car.price,
      date: (car.insuranceValidTill as Date).toISOString(),
      daysRemaining: Math.ceil(((car.insuranceValidTill as Date).getTime() - now.getTime()) / DAY_MS)
    }));

    const alertsReservations: DashboardAlert[] = reservationCars.map((car) => ({
      id: car.id,
      stockId: car.stockId,
      title: car.title,
      slug: car.slug,
      price: car.price,
      date: (car.reservedUntil as Date).toISOString(),
      daysRemaining: Math.ceil(((car.reservedUntil as Date).getTime() - now.getTime()) / DAY_MS)
    }));

    const seriesMap = new Map<string, number>();
    for (let offset = 13; offset >= 0; offset -= 1) {
      const day = new Date(today.getTime() - offset * DAY_MS);
      seriesMap.set(day.toISOString().slice(0, 10), 0);
    }
    for (const enquiry of recentEnquiries) {
      const key = enquiry.createdAt.toISOString().slice(0, 10);
      seriesMap.set(key, (seriesMap.get(key) ?? 0) + 1);
    }

    const enquiryCarIds = mostEnquiredGroups
      .map((group) => group.carId)
      .filter((id): id is string => id !== null);
    const enquiryCars = enquiryCarIds.length
      ? await prisma.car.findMany({
          where: { id: { in: enquiryCarIds } },
          select: { id: true, stockId: true, title: true, slug: true }
        })
      : [];
    const carById = new Map(enquiryCars.map((car) => [car.id, car]));

    const mostEnquired: DashboardTopCar[] = mostEnquiredGroups
      .map((group) => {
        const car = group.carId ? carById.get(group.carId) : undefined;
        if (!car) return null;
        return {
          id: car.id,
          stockId: car.stockId,
          title: car.title,
          slug: car.slug,
          count: group._count._all
        };
      })
      .filter((car): car is DashboardTopCar => car !== null);

    const mostViewed: DashboardTopCar[] = mostViewedRows.map((car) => ({
      id: car.id,
      stockId: car.stockId,
      title: car.title,
      slug: car.slug,
      count: car.viewCount
    }));

    const soldCars = await prisma.car.findMany({
      where: { status: "SOLD", soldDate: { gte: monthStart, not: null } },
      select: {
        soldPrice: true,
        purchasePrice: true,
        expenses: { select: { amount: true } }
      }
    });
    const profitThisMonth: number | null = soldCars.reduce((sum, car) => {
      if (car.soldPrice === null || car.purchasePrice === null) return sum;
      const expenses = car.expenses.reduce((total, item) => total + item.amount, 0);
      return sum + car.soldPrice - car.purchasePrice - expenses;
    }, 0);

    res.json({
      data: dashboardSchema.parse({
        counts: {
          totalCars,
          available,
          reserved,
          sold,
          comingSoon,
          newEnquiriesToday,
          newEnquiriesWeek,
          followUpsDue
        },
        inventoryValue: inventoryAggregate._sum.price ?? 0,
        profitThisMonth,
        ageing: {
          buckets,
          oldest: stock.slice(0, 8)
        },
        alerts: {
          insuranceExpiring: alertsInsurance,
          reservationsExpiring: alertsReservations
        },
        enquiriesOverTime: [...seriesMap.entries()].map(([date, count]) => ({ date, count })),
        mostEnquired,
        mostViewed
      })
    });
  })
);
