import { Router } from "express";
import {
  publicContentSchema,
  publicBlogPostSchema,
  type PublicContent
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { readSettings } from "../lib/settings.js";

export const contentRouter = Router();

contentRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [settings, showrooms, banners, testimonials, faqs, posts] = await Promise.all([
      readSettings(),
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
      }),
      prisma.blogPost.findMany({
        where: { isPublished: true },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          coverImage: true,
          author: true,
          category: true,
          readMinutes: true,
          publishedAt: true
        }
      })
    ]);

    const payload = publicContentSchema.parse({
      settings,
      showrooms: showrooms.map((showroom) => ({
        ...showroom,
        createdAt: showroom.createdAt.toISOString(),
        updatedAt: showroom.updatedAt.toISOString()
      })),
      banners: banners.map((banner) => ({
        id: banner.id,
        title: banner.title,
        subtitle: banner.subtitle,
        imageUrl: banner.imageUrl,
        linkUrl: banner.linkUrl,
        placement: banner.placement,
        order: banner.order
      })),
      testimonials: testimonials.map((item) => ({
        id: item.id,
        name: item.name,
        city: item.city,
        rating: item.rating,
        quote: item.quote,
        carName: item.carName,
        order: item.order
      })),
      faqs: faqs.map((item) => ({
        id: item.id,
        question: item.question,
        answer: item.answer,
        category: item.category,
        order: item.order
      })),
      posts: posts.map((post) => ({
        ...post,
        publishedAt: post.publishedAt?.toISOString() ?? null
      }))
    } satisfies PublicContent);

    res.json({ data: payload });
  })
);

contentRouter.get(
  "/blog/:slug",
  asyncHandler(async (req, res) => {
    const slug = req.params.slug;
    if (!slug) throw AppError.badRequest("Missing post slug.");

    const post = await prisma.blogPost.findUnique({ where: { slug } });
    if (!post || !post.isPublished) {
      throw AppError.notFound("That article could not be found.");
    }

    res.json({
      data: publicBlogPostSchema.parse({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        content: post.content,
        coverImage: post.coverImage,
        author: post.author,
        category: post.category,
        readMinutes: post.readMinutes,
        publishedAt: post.publishedAt?.toISOString() ?? null,
        seoTitle: post.seoTitle,
        seoDescription: post.seoDescription,
        updatedAt: post.updatedAt.toISOString()
      })
    });
  })
);
