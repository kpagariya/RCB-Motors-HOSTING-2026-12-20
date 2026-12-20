import { Router, type Request } from "express";
import {
  DEFAULT_PAGE_SEO,
  PAGE_SEO_PATHS,
  carSeoAdminSchema,
  carSeoUpdateSchema,
  pageSeoAdminSchema,
  pageSeoUpdateSchema,
  type CarSeoUpdateInput,
  type PageSeoUpdateInput
} from "@rcbmotors/shared";
import type { Prisma } from "@prisma/client";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { uniqueSlug } from "../../lib/cars.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminSeoRouter = Router();

const canEdit = requireRole("OWNER");

function actor(req: Request) {
  if (!req.user) throw AppError.unauthorized("Sign in to continue.");
  return req.user;
}

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw AppError.badRequest(`Missing ${name}.`);
  return value;
}

/* -------------------------------------------------------------------------- */
/* Page SEO                                                                   */
/* -------------------------------------------------------------------------- */

adminSeoRouter.get(
  "/pages",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.pageSeo.findMany();
    const byPath = new Map(rows.map((row) => [row.path, row]));

    const pages = PAGE_SEO_PATHS.map((path) => {
      const row = byPath.get(path);
      if (row) {
        return pageSeoAdminSchema.parse({
          id: row.id,
          path: row.path,
          title: row.title,
          description: row.description,
          ogImage: row.ogImage,
          updatedAt: row.updatedAt.toISOString()
        });
      }
      return pageSeoAdminSchema.parse({
        id: `default:${path}`,
        path,
        title: DEFAULT_PAGE_SEO[path].title,
        description: DEFAULT_PAGE_SEO[path].description,
        ogImage: null,
        updatedAt: new Date(0).toISOString()
      });
    });

    res.json({ data: pages });
  })
);

adminSeoRouter.patch(
  "/pages/:id",
  canEdit,
  validate({ body: pageSeoUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as PageSeoUpdateInput;

    const row = await prisma.pageSeo.findUnique({ where: { id } });
    if (!row) throw AppError.notFound("That page SEO entry was not found.");

    const updated = await prisma.pageSeo.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.ogImage !== undefined ? { ogImage: input.ogImage } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "PageSeo",
      entityId: updated.id,
      before: { title: row.title, description: row.description },
      after: { title: updated.title, description: updated.description },
      ip: requestIp(req)
    });

    res.json({
      data: pageSeoAdminSchema.parse({
        id: updated.id,
        path: updated.path,
        title: updated.title,
        description: updated.description,
        ogImage: updated.ogImage,
        updatedAt: updated.updatedAt.toISOString()
      })
    });
  })
);

/** Creates the row for a path that is still using defaults. */
adminSeoRouter.post(
  "/pages",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const path = typeof req.body?.path === "string" ? req.body.path : "";
    if (!PAGE_SEO_PATHS.includes(path as (typeof PAGE_SEO_PATHS)[number])) {
      throw AppError.badRequest("Choose a known page path.");
    }
    const defaults = DEFAULT_PAGE_SEO[path as (typeof PAGE_SEO_PATHS)[number]];
    const created = await prisma.pageSeo.upsert({
      where: { path },
      create: {
        path,
        title: defaults.title,
        description: defaults.description
      },
      update: {}
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "PageSeo",
      entityId: created.id,
      after: { path: created.path },
      ip: requestIp(req)
    });
    res.status(201).json({
      data: pageSeoAdminSchema.parse({
        id: created.id,
        path: created.path,
        title: created.title,
        description: created.description,
        ogImage: created.ogImage,
        updatedAt: created.updatedAt.toISOString()
      })
    });
  })
);

/* -------------------------------------------------------------------------- */
/* Per-car SEO                                                                */
/* -------------------------------------------------------------------------- */

const carSeoInclude = {
  images: { where: { isCover: true }, take: 1 }
} satisfies Prisma.CarInclude;

adminSeoRouter.get(
  "/cars",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const rows = await prisma.car.findMany({
      where: q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { stockId: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } }
            ]
          }
        : undefined,
      include: carSeoInclude,
      orderBy: { createdAt: "desc" },
      take: 300
    });

    res.json({
      data: rows.map((car) =>
        carSeoAdminSchema.parse({
          id: car.id,
          stockId: car.stockId,
          title: car.title,
          slug: car.slug,
          status: car.status,
          seoTitle: car.seoTitle,
          seoDescription: car.seoDescription,
          ogImage: car.ogImage,
          coverImage: car.images[0]?.url ?? null,
          updatedAt: car.updatedAt.toISOString()
        })
      )
    });
  })
);

adminSeoRouter.patch(
  "/cars/:id",
  canEdit,
  validate({ body: carSeoUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as CarSeoUpdateInput;

    const current = await prisma.car.findUnique({
      where: { id },
      include: carSeoInclude
    });
    if (!current) throw AppError.notFound("That vehicle was not found.");

    let slug: string | undefined;
    if (input.slug !== undefined && input.slug !== current.slug) {
      slug = await uniqueSlug(input.slug, current.id);
    }

    const updated = await prisma.car.update({
      where: { id },
      data: {
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined
          ? { seoDescription: input.seoDescription }
          : {}),
        ...(input.ogImage !== undefined ? { ogImage: input.ogImage } : {}),
        ...(slug !== undefined ? { slug } : {})
      },
      include: carSeoInclude
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Car",
      entityId: updated.id,
      before: {
        slug: current.slug,
        seoTitle: current.seoTitle,
        seoDescription: current.seoDescription
      },
      after: {
        slug: updated.slug,
        seoTitle: updated.seoTitle,
        seoDescription: updated.seoDescription
      },
      ip: requestIp(req)
    });

    res.json({
      data: carSeoAdminSchema.parse({
        id: updated.id,
        stockId: updated.stockId,
        title: updated.title,
        slug: updated.slug,
        status: updated.status,
        seoTitle: updated.seoTitle,
        seoDescription: updated.seoDescription,
        ogImage: updated.ogImage,
        coverImage: updated.images[0]?.url ?? null,
        updatedAt: updated.updatedAt.toISOString()
      })
    });
  })
);
