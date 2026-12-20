import { Prisma } from "@prisma/client";
import {
  siteContentSchema,
  siteSettingsSchema,
  type AboutContent,
  type ClientsContent,
  type DealershipSettings,
  type SiteContent,
  type SiteSettings,
  type TrustStat
} from "@rcbmotors/shared";
import { env } from "../env.js";
import { prisma } from "./prisma.js";

/**
 * Default contact details come from the environment. Email and address are
 * seeded values (see prisma/seed/content.ts) because they are not in env.
 * The contact email is the dealership mailbox supplied by RCB Motors and
 * is used site-wide (settings defaults, seed data, client fallback).
 */
export const DEFAULT_DEALERSHIP: DealershipSettings = {
  name: env.DEALERSHIP_NAME,
  logoUrl: "/brand/logo-on-dark.png",
  phone: env.PHONE,
  whatsapp: env.WHATSAPP_NUMBER,
  email: "Info.rightcarbuy@gmail.com",
  address: "Lotus Business Park, Veera Desai Industrial Estate, Andheri West, Mumbai, Maharashtra 400053",
  openingHours: "Mon–Sun · 10:00–19:30",
  socials: { instagram: "", facebook: "", youtube: "", linkedin: "", x: "" }
};

/** Seeded about-page text. Keep in sync with the seed (server/prisma/seed). */
export const DEFAULT_ABOUT_CONTENT: AboutContent = {
  heroTitle: "Redefining the Pre-Owned Luxury Car Experience",
  heroIntro:
    "RCB Motors is a Mumbai-based luxury pre-owned car company, built on trust, transparency and a premium ownership experience.",
  heroImageUrl: "",
  promiseTitle: "Our Promise. Your Peace of Mind.",
  promiseClosing:
    "At RCB Motors, we don't just sell luxury cars. We stand behind the quality, history and integrity of every vehicle we offer.",
  promises: [
    { title: "Single Owner", description: "Carefully selected ownership history." },
    { title: "Non Accidental", description: "Accident history checked." },
    { title: "Non Flooded", description: "Flood damage checks." },
    { title: "Genuine Kilometres", description: "Mileage verification." },
    { title: "Service History", description: "Service records reviewed." },
    { title: "Clean Paperwork", description: "Documentation checked." }
  ],
  storyParagraphs: [
    "RCB Motors was built on a passion for automobiles and a vision to bring a more refined, transparent and trustworthy experience to the pre-owned luxury car market.",
    "Based in Mumbai, we specialise in premium automobiles and believe that purchasing a luxury vehicle should be as exceptional as owning one.",
    "Over the years, we have focused on building lasting relationships through carefully selected vehicles, transparent transactions and customer-first service."
  ],
  storyBelief: "Luxury is what you drive. Trust is what we stand for.",
  principles: [
    { title: "Curated Inventory", description: "Carefully selected premium automobiles." },
    { title: "Transparent Process", description: "Honest dealings and vehicle quality checks." },
    { title: "Premium Experience", description: "A personalised buying and selling journey." }
  ],
  stats: []
};

/** Seeded clients-page text. Stat fields stay empty (hidden) until filled in admin. */
export const DEFAULT_CLIENTS_CONTENT: ClientsContent = {
  eyebrow: "Our Clients",
  headline: "A Trusted Partner for Leading Brands",
  intro:
    "Proud to be the preferred choice for India's leading automotive brands, banks, studios and corporate houses.",
  statValue: "",
  statLabel: ""
};

/**
 * No default trust stats: numbers are shown only when entered by an admin
 * in Settings, so no unverified figure is ever published by default.
 */
export const DEFAULT_TRUST_STATS: TrustStat[] = [];

function asObject(value: Prisma.JsonValue): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readSettingValue(rows: Map<string, Prisma.JsonValue>, key: string): Prisma.JsonValue {
  return rows.get(key) ?? null;
}

export async function readSettings(): Promise<SiteSettings> {
  const rows = await prisma.siteSetting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));

  const rawDealership = asObject(readSettingValue(map, "dealership"));
  const dealership: DealershipSettings = {
    ...DEFAULT_DEALERSHIP,
    ...Object.fromEntries(
      Object.entries(rawDealership).filter(([, value]) => value !== null && value !== undefined)
    ),
    socials: {
      ...DEFAULT_DEALERSHIP.socials,
      ...asObject(rawDealership.socials as Prisma.JsonValue)
    }
  } as DealershipSettings;

  const rawTrust = readSettingValue(map, "trustStats");
  const trustStats = Array.isArray(rawTrust)
    ? (rawTrust as unknown[]).filter(
        (item): item is TrustStat =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as TrustStat).label === "string" &&
          typeof (item as TrustStat).value === "string"
      )
    : DEFAULT_TRUST_STATS;

  const rawShowSold = readSettingValue(map, "showSoldCars");
  const showSoldCars = typeof rawShowSold === "boolean" ? rawShowSold : false;

  const rawGoogleReviewsUrl = readSettingValue(map, "googleReviewsUrl");
  const googleReviewsUrl = typeof rawGoogleReviewsUrl === "string" ? rawGoogleReviewsUrl : "";
  const rawGoogleWriteReviewUrl = readSettingValue(map, "googleWriteReviewUrl");
  const googleWriteReviewUrl =
    typeof rawGoogleWriteReviewUrl === "string" ? rawGoogleWriteReviewUrl : "";
  const rawGoogleRating = readSettingValue(map, "googleRating");
  const googleRating =
    typeof rawGoogleRating === "number" && rawGoogleRating >= 0 && rawGoogleRating <= 5
      ? rawGoogleRating
      : null;
  const rawGoogleReviewCount = readSettingValue(map, "googleReviewCount");
  const googleReviewCount =
    typeof rawGoogleReviewCount === "number" &&
    Number.isInteger(rawGoogleReviewCount) &&
    rawGoogleReviewCount >= 0
      ? rawGoogleReviewCount
      : null;
  const rawShowReviews = readSettingValue(map, "showReviews");
  const showReviews = typeof rawShowReviews === "boolean" ? rawShowReviews : true;

  return siteSettingsSchema.parse({
    dealership,
    trustStats,
    showSoldCars,
    googleReviewsUrl,
    googleWriteReviewUrl,
    googleRating,
    googleReviewCount,
    showReviews
  });
}

async function upsertJson(key: string, value: Prisma.InputJsonValue | null): Promise<void> {
  const stored = value === null ? Prisma.JsonNull : value;
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: stored },
    update: { value: stored }
  });
}

/** Write one raw JSON setting (used for the Google sync cache timestamp). */
export async function writeJsonSetting(key: string, value: Prisma.InputJsonValue): Promise<void> {
  await upsertJson(key, value);
}

export async function readJsonSetting(key: string): Promise<Prisma.JsonValue | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  return row ? row.value : null;
}

export async function writeSettings(input: {
  dealership?: Partial<DealershipSettings>;
  trustStats?: TrustStat[];
  showSoldCars?: boolean;
  googleReviewsUrl?: string;
  googleWriteReviewUrl?: string;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  showReviews?: boolean;
}): Promise<SiteSettings> {
  if (input.dealership !== undefined) {
    const current = await readSettings();
    await upsertJson("dealership", {
      ...current.dealership,
      ...input.dealership,
      socials: { ...current.dealership.socials, ...(input.dealership.socials ?? {}) }
    } as Prisma.InputJsonValue);
  }
  if (input.trustStats !== undefined) {
    await upsertJson("trustStats", input.trustStats as unknown as Prisma.InputJsonValue);
  }
  if (input.showSoldCars !== undefined) {
    await upsertJson("showSoldCars", input.showSoldCars);
  }
  if (input.googleReviewsUrl !== undefined) {
    await upsertJson("googleReviewsUrl", input.googleReviewsUrl);
  }
  if (input.googleWriteReviewUrl !== undefined) {
    await upsertJson("googleWriteReviewUrl", input.googleWriteReviewUrl);
  }
  if (input.googleRating !== undefined) {
    await upsertJson("googleRating", input.googleRating as Prisma.InputJsonValue);
  }
  if (input.googleReviewCount !== undefined) {
    await upsertJson("googleReviewCount", input.googleReviewCount as Prisma.InputJsonValue);
  }
  if (input.showReviews !== undefined) {
    await upsertJson("showReviews", input.showReviews);
  }
  return readSettings();
}

/* -------------------------------------------------------------------------- */
/* Site content (about + clients page text, stored as setting keys)           */
/* -------------------------------------------------------------------------- */

function mergeAbout(stored: Record<string, unknown>): AboutContent {
  const merged: AboutContent = { ...DEFAULT_ABOUT_CONTENT };
  for (const key of [
    "heroTitle",
    "heroIntro",
    "heroImageUrl",
    "promiseTitle",
    "promiseClosing",
    "storyBelief"
  ] as const) {
    if (typeof stored[key] === "string") merged[key] = stored[key] as string;
  }
  if (Array.isArray(stored.promises)) merged.promises = stored.promises as AboutContent["promises"];
  if (Array.isArray(stored.storyParagraphs)) {
    merged.storyParagraphs = stored.storyParagraphs as AboutContent["storyParagraphs"];
  }
  if (Array.isArray(stored.principles)) {
    merged.principles = stored.principles as AboutContent["principles"];
  }
  if (Array.isArray(stored.stats)) merged.stats = stored.stats as AboutContent["stats"];
  return merged;
}

function mergeClients(stored: Record<string, unknown>): ClientsContent {
  const merged: ClientsContent = { ...DEFAULT_CLIENTS_CONTENT };
  for (const key of ["eyebrow", "headline", "intro", "statValue", "statLabel"] as const) {
    if (typeof stored[key] === "string") merged[key] = stored[key] as string;
  }
  return merged;
}

export async function readSiteContent(): Promise<SiteContent> {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: ["aboutContent", "clientsContent"] } }
  });
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const about = mergeAbout(asObject(map.get("aboutContent") ?? null));
  const clients = mergeClients(asObject(map.get("clientsContent") ?? null));
  const parsed = siteContentSchema.safeParse({ about, clients });
  return parsed.success ? parsed.data : { about: DEFAULT_ABOUT_CONTENT, clients: DEFAULT_CLIENTS_CONTENT };
}

export async function writeSiteContent(input: {
  about?: Partial<AboutContent>;
  clients?: Partial<ClientsContent>;
}): Promise<SiteContent> {
  const current = await readSiteContent();
  if (input.about !== undefined) {
    await upsertJson("aboutContent", {
      ...current.about,
      ...input.about
    } as unknown as Prisma.InputJsonValue);
  }
  if (input.clients !== undefined) {
    await upsertJson("clientsContent", {
      ...current.clients,
      ...input.clients
    } as unknown as Prisma.InputJsonValue);
  }
  return readSiteContent();
}
