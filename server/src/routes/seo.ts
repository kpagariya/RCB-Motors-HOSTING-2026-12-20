import { Router } from "express";
import {
  DEFAULT_PAGE_SEO,
  PAGE_SEO_PATHS,
  publicPageSeoListSchema,
  type PublicPageSeo
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { prisma } from "../lib/prisma.js";

export const seoRouter = Router();

seoRouter.get(
  "/pages",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.pageSeo.findMany();
    const byPath = new Map(rows.map((row) => [row.path, row]));

    const pages = PAGE_SEO_PATHS.map((path) => {
      const row = byPath.get(path);
      return {
        path,
        title: row?.title || DEFAULT_PAGE_SEO[path].title,
        description: row?.description || DEFAULT_PAGE_SEO[path].description,
        ogImage: row?.ogImage ?? null
      };
    });

    res.json({ data: publicPageSeoListSchema.parse(pages) satisfies PublicPageSeo });
  })
);
