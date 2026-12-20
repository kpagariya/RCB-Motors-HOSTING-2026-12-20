import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Express, type Request } from "express";
import { DEFAULT_PAGE_SEO, PAGE_SEO_PATHS, type PageSeoPath } from "@rcbmotors/shared";
import { env } from "../env.js";
import { asyncHandler } from "./async-handler.js";
import { logger } from "./logger.js";
import { prisma } from "./prisma.js";
import { publicStatusFilter } from "./publicCars.js";
import { readSettings } from "./settings.js";

/**
 * Production serving of the built client, link-preview metadata injection
 * for vehicle pages, and dynamic /sitemap.xml + /robots.txt.
 *
 * WhatsApp/Google crawlers do not run JavaScript, so for
 * GET /collection/:slug and GET /cars/:slug the index.html template is
 * served with the vehicle's title, description, price and cover image
 * already injected into <title> and the Open Graph / Twitter tags.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

export const CLIENT_DIST_DIR = env.CLIENT_DIST_DIR
  ? path.resolve(env.CLIENT_DIST_DIR)
  : // here is server/src/lib (dev) or server/dist/lib (build): three levels
    // up is the repository root in both layouts.
    path.resolve(here, "../../../client/dist");

const INDEX_HTML = path.join(CLIENT_DIST_DIR, "index.html");

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

export function formatRupeesServer(value: number): string {
  return inr.format(Math.round(value));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function siteBase(req: Request): string {
  const fromEnv = env.PUBLIC_SITE_URL.replace(/\/+$/, "");
  // In production the configured public URL is authoritative. In development
  // PUBLIC_SITE_URL points at the Vite origin (5173) while this server may be
  // the one serving the build (4000), so prefer the request origin there.
  if (env.NODE_ENV === "production") return fromEnv;
  const host = req.get("host");
  return host ? `${req.protocol}://${host}` : fromEnv;
}

function absoluteUrl(base: string, url: string | null | undefined): string | null {
  if (!url || url.trim().length === 0) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${base}/${url.replace(/^\/+/, "")}`;
}

interface CarMeta {
  title: string;
  description: string;
  image: string | null;
  urlPath: string;
  price: number | null;
  /** Optional LCP image to preload (home hero banner). */
  preloadImage?: string | null;
}

function setMetaTag(html: string, kind: "name" | "property", key: string, content: string): string {
  const pattern = new RegExp(
    `<meta\\s+${kind}=\\"${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\"[^>]*>`,
    "i"
  );
  const tag = `<meta ${kind}="${key}" content="${escapeHtml(content)}" />`;
  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }
  return html.replace("</head>", `  ${tag}\n  </head>`);
}

export function injectMeta(html: string, meta: CarMeta, base: string): string {
  const url = `${base}${meta.urlPath}`;
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);

  out = setMetaTag(out, "name", "description", meta.description);
  out = setMetaTag(out, "property", "og:title", meta.title);
  out = setMetaTag(out, "property", "og:description", meta.description);
  out = setMetaTag(out, "property", "og:url", url);
  out = setMetaTag(out, "property", "og:type", meta.price !== null ? "product" : "website");
  out = setMetaTag(out, "name", "twitter:card", "summary_large_image");
  out = setMetaTag(out, "name", "twitter:title", meta.title);
  out = setMetaTag(out, "name", "twitter:description", meta.description);

  if (meta.image) {
    out = setMetaTag(out, "property", "og:image", meta.image);
    out = setMetaTag(out, "name", "twitter:image", meta.image);
  }
  if (meta.price !== null) {
    out = setMetaTag(out, "property", "product:price:amount", String(meta.price));
    out = setMetaTag(out, "property", "product:price:currency", "INR");
  }

  if (meta.preloadImage) {
    const preload = `<link rel="preload" as="image" href="${escapeHtml(meta.preloadImage)}" fetchpriority="high" />`;
    out = out.replace("</head>", `  ${preload}\n  </head>`);
  }

  // Canonical link so /cars/:slug previews resolve to the canonical page.
  const canonical = `<link rel="canonical" href="${escapeHtml(url)}" />`;
  out = /<link\s+rel="canonical"[^>]*>/i.test(out)
    ? out.replace(/<link\s+rel="canonical"[^>]*>/i, canonical)
    : out.replace("</head>", `  ${canonical}\n  </head>`);

  return out;
}

async function carMeta(base: string, slug: string): Promise<CarMeta | null> {
  const car = await prisma.car.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      price: true,
      status: true,
      seoTitle: true,
      seoDescription: true,
      ogImage: true,
      make: true,
      model: true,
      yearOfManufacture: true,
      kmsDriven: true,
      stockId: true,
      images: {
        where: { isCover: true },
        select: { url: true },
        take: 1
      }
    }
  });
  if (!car || car.status === "DRAFT") return null;

  const fallbackImage = await prisma.carImage.findFirst({
    where: { carId: car.id },
    select: { url: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }]
  });

  const coverUrl = car.images[0]?.url ?? fallbackImage?.url ?? null;
  const title =
    car.seoTitle && car.seoTitle.trim()
      ? car.seoTitle.trim()
      : `${car.title} for sale | RCB Motors`;
  const description =
    car.seoDescription && car.seoDescription.trim()
      ? car.seoDescription.trim()
      : `${car.title} at ${formatRupeesServer(car.price)} (${car.stockId}) — ${formatRupeesServer(car.price)} at RCB Motors. ${car.yearOfManufacture}, ${new Intl.NumberFormat("en-IN").format(car.kmsDriven)} km.`;

  return {
    title,
    description,
    image: absoluteUrl(base, car.ogImage ?? coverUrl),
    urlPath: `/collection/${car.slug}`,
    price: car.price,
    // The gallery cover is the LCP image on vehicle pages.
    preloadImage: absoluteUrl(base, coverUrl)
  };
}

/**
 * Title/description/Open Graph for a static page, from the admin-managed
 * PageSeo row merged over the shared defaults — the same source the SPA
 * reads via GET /api/seo/pages, so crawlers that do not run JavaScript see
 * exactly what a browser renders.
 */
async function pageMeta(base: string, pagePath: PageSeoPath): Promise<CarMeta> {
  const row = await prisma.pageSeo.findUnique({ where: { path: pagePath } });
  const fallback = DEFAULT_PAGE_SEO[pagePath];

  // LCP images whose URLs are only known after an API response — preload
  // them from the HTML so the browser fetches in parallel with the JS.
  // Home: the hero banner. Collection: the first available car's cover
  // (the default listing leads with available cars, newest first).
  let preloadImage: string | null = null;
  if (pagePath === "/collection") {
    const first = await prisma.car.findFirst({
      where: { status: "AVAILABLE" },
      select: { id: true },
      orderBy: { createdAt: "desc" }
    });
    if (first) {
      const cover =
        (await prisma.carImage.findFirst({
          where: { carId: first.id, isCover: true },
          select: { url: true }
        })) ??
        (await prisma.carImage.findFirst({
          where: { carId: first.id },
          select: { url: true },
          orderBy: [{ order: "asc" }, { createdAt: "asc" }]
        }));
      preloadImage = absoluteUrl(base, cover?.url ?? null);
    }
  }
  if (pagePath === "/") {
    // The hero displays the active admin HOME_HERO banner image, falling
    // back to the bundled showroom photo — preload exactly that image so
    // LCP discovery does not wait for the /api/home payload.
    const now = new Date();
    const banner = await prisma.banner.findFirst({
      where: {
        placement: "HOME_HERO",
        isActive: true,
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }]
      },
      select: { imageUrl: true },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }]
    });
    preloadImage = absoluteUrl(base, banner?.imageUrl ?? "/img/hero.webp");
  }

  return {
    title: row?.title?.trim() || fallback.title,
    description: row?.description?.trim() || fallback.description,
    image: absoluteUrl(base, row?.ogImage ?? "/brand/og-brand.png"),
    urlPath: pagePath,
    price: null,
    preloadImage
  };
}

async function readIndexHtml(): Promise<string | null> {
  try {
    return await readFile(INDEX_HTML, "utf8");
  } catch {
    return null;
  }
}

export function buildRobotsTxt(base: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin/",
    "Disallow: /api/",
    "",
    `Sitemap: ${base}/sitemap.xml`,
    ""
  ].join("\n");
}

export async function buildSitemapXml(base: string): Promise<string> {
  const settings = await readSettings();
  const [cars, posts] = await Promise.all([
    prisma.car.findMany({
      where: { status: publicStatusFilter(settings.showSoldCars) },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: "asc" }
    }),
    prisma.blogPost.findMany({
      where: { isPublished: true },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: "asc" }
    })
  ]);

  const entries: Array<{ loc: string; lastmod?: string }> = PAGE_SEO_PATHS.map((pagePath) => ({
    loc: `${base}${pagePath === "/" ? "/" : pagePath}`
  }));
  for (const car of cars) {
    entries.push({
      loc: `${base}/collection/${car.slug}`,
      lastmod: car.updatedAt.toISOString()
    });
  }
  for (const post of posts) {
    entries.push({
      loc: `${base}/blog/${post.slug}`,
      lastmod: post.updatedAt.toISOString()
    });
  }

  const body = entries
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${
          entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ""
        }\n  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** Registers static client serving, SEO injection, sitemap and robots. */
export function registerPublicSite(app: Express): void {
  if (!existsSync(INDEX_HTML)) {
    logger.warn(
      { clientDist: CLIENT_DIST_DIR },
      "Client build not found; public site serving is disabled (run the client build first)"
    );
    return;
  }

  app.get("/robots.txt", (req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(buildRobotsTxt(siteBase(req)));
  });

  app.get(
    "/sitemap.xml",
    asyncHandler(async (req, res) => {
      const xml = await buildSitemapXml(siteBase(req));
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.send(xml);
    })
  );

  // Vehicle pages: inject OG/Twitter/title metadata for crawlers and previews.
  const carPageHandler = asyncHandler(async (req, res) => {
    const slug = req.params.slug;
    const html = await readIndexHtml();
    if (!html) {
      res.status(404).type("html").send("Vehicle not found.");
      return;
    }
    const base = siteBase(req);
    const meta = slug ? await carMeta(base, slug) : null;
    if (!meta) {
      const notFound = injectMeta(
        html,
        {
          title: "Page not found | RCB Motors",
          description: "This vehicle is no longer available. Browse the current RCB Motors collection.",
          image: null,
          urlPath: `/collection/${slug ?? ""}`,
          price: null
        },
        base
      );
      res.status(404).type("html").send(notFound);
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.type("html").send(injectMeta(html, meta, base));
  });
  app.get("/cars/:slug", carPageHandler);
  app.get("/collection/:slug", carPageHandler);

  app.use(
    express.static(CLIENT_DIST_DIR, {
      index: false,
      maxAge: env.NODE_ENV === "production" ? "7d" : 0,
      fallthrough: true,
      setHeaders: (res, filePath) => {
        // Vite emits content-hashed filenames under /assets — cache them
        // for a year. index.html itself is always revalidated (see the
        // fallback below) so a deploy is picked up immediately.
        if (env.NODE_ENV !== "production") return;
        const normalised = filePath.replace(/\\/g, "/");
        if (normalised.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    })
  );

  // SPA fallback for every other page route. Static marketing pages get
  // their admin/default SEO meta injected for non-JavaScript crawlers;
  // everything else (admin, utility routes) gets the plain shell.
  app.get("*", asyncHandler(async (req, res) => {
    const html = await readIndexHtml();
    if (!html) {
      res.status(404).type("html").send("Not found.");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    const pagePath = req.path as PageSeoPath;
    if ((PAGE_SEO_PATHS as readonly string[]).includes(pagePath)) {
      const base = siteBase(req);
      res.type("html").send(injectMeta(html, await pageMeta(base, pagePath), base));
      return;
    }
    res.type("html").send(html);
  }));
}
