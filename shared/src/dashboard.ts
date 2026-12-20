import { z } from "zod";
import { isoDateSchema } from "./common.js";
import { CAR_STATUSES } from "./enums.js";

export const dashboardCountsSchema = z.object({
  totalCars: z.number().int().nonnegative(),
  available: z.number().int().nonnegative(),
  reserved: z.number().int().nonnegative(),
  sold: z.number().int().nonnegative(),
  comingSoon: z.number().int().nonnegative(),
  newEnquiriesToday: z.number().int().nonnegative(),
  newEnquiriesWeek: z.number().int().nonnegative(),
  followUpsDue: z.number().int().nonnegative()
});

export type DashboardCounts = z.infer<typeof dashboardCountsSchema>;

export const dashboardAgeingBucketSchema = z.object({
  label: z.string(),
  minDays: z.number().int().nonnegative(),
  maxDays: z.number().int().nonnegative().nullable(),
  count: z.number().int().nonnegative(),
  value: z.number().int().nonnegative()
});

export type DashboardAgeingBucket = z.infer<typeof dashboardAgeingBucketSchema>;

export const dashboardStockCarSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  title: z.string(),
  slug: z.string(),
  status: z.enum(CAR_STATUSES),
  price: z.number().int().nonnegative(),
  daysInStock: z.number().int().nonnegative(),
  listedAt: isoDateSchema
});

export type DashboardStockCar = z.infer<typeof dashboardStockCarSchema>;

export const dashboardAlertSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  title: z.string(),
  slug: z.string(),
  date: isoDateSchema,
  daysRemaining: z.number().int(),
  price: z.number().int().nonnegative()
});

export type DashboardAlert = z.infer<typeof dashboardAlertSchema>;

export const dashboardTopCarSchema = z.object({
  id: z.string(),
  stockId: z.string(),
  title: z.string(),
  slug: z.string(),
  count: z.number().int().nonnegative()
});

export type DashboardTopCar = z.infer<typeof dashboardTopCarSchema>;

export const dashboardSeriesPointSchema = z.object({
  date: z.string(),
  count: z.number().int().nonnegative()
});

export type DashboardSeriesPoint = z.infer<typeof dashboardSeriesPointSchema>;

export const dashboardSchema = z.object({
  counts: dashboardCountsSchema,
  inventoryValue: z.number().int().nonnegative(),
  profitThisMonth: z.number().int().nullable(),
  ageing: z.object({
    buckets: z.array(dashboardAgeingBucketSchema),
    oldest: z.array(dashboardStockCarSchema)
  }),
  alerts: z.object({
    insuranceExpiring: z.array(dashboardAlertSchema),
    reservationsExpiring: z.array(dashboardAlertSchema)
  }),
  enquiriesOverTime: z.array(dashboardSeriesPointSchema),
  mostEnquired: z.array(dashboardTopCarSchema),
  mostViewed: z.array(dashboardTopCarSchema)
});

export type Dashboard = z.infer<typeof dashboardSchema>;
