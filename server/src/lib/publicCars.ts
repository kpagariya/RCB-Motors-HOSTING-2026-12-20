import type { Prisma } from "@prisma/client";

/**
 * Shared public-list plumbing for every customer-facing car response.
 * Only public columns are selected; price history is fetched solely to
 * derive `previousPrice`/`hasPriceDropped` and is never returned itself.
 */
export const publicListSelect = {
  id: true,
  stockId: true,
  slug: true,
  make: true,
  model: true,
  variant: true,
  title: true,
  yearOfManufacture: true,
  yearOfRegistration: true,
  ownerCount: true,
  fuelType: true,
  transmission: true,
  bodyType: true,
  colour: true,
  kmsDriven: true,
  registrationCode: true,
  engineCc: true,
  powerBhp: true,
  seats: true,
  price: true,
  features: true,
  status: true,
  isFeatured: true,
  featuredOrder: true,
  createdAt: true,
  images: { orderBy: [{ isCover: "desc" }, { order: "asc" }] },
  priceHistory: {
    select: { price: true },
    orderBy: { createdAt: "desc" },
    take: 5
  }
} satisfies Prisma.CarSelect;

export type PublicListRow = Prisma.CarGetPayload<{ select: typeof publicListSelect }>;

/**
 * The most recent distinct price before the current one, reported only when
 * it was higher than the current price (a genuine price drop).
 */
export function derivePriceDrop(
  currentPrice: number,
  history: Array<{ price: number }>
): { previousPrice: number | null; hasPriceDropped: boolean } {
  const prior = history.find((entry) => entry.price !== currentPrice);
  if (!prior || prior.price <= currentPrice) {
    return { previousPrice: null, hasPriceDropped: false };
  }
  return { previousPrice: prior.price, hasPriceDropped: true };
}

export function serializePublicListItem(row: PublicListRow) {
  const { priceHistory, createdAt, ...rest } = row;
  return {
    ...rest,
    createdAt: createdAt.toISOString(),
    ...derivePriceDrop(row.price, priceHistory)
  };
}

/** Statuses a visitor may see. DRAFT is never public. */
export function publicStatusFilter(showSoldCars: boolean): Prisma.EnumCarStatusFilter {
  return showSoldCars
    ? { in: ["AVAILABLE", "RESERVED", "COMING_SOON", "SOLD"] }
    : { in: ["AVAILABLE", "RESERVED", "COMING_SOON"] };
}
