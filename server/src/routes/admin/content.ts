import { Router, type Request } from "express";
import {
  bannerInputSchema,
  bannerUpdateSchema,
  blogPostInputSchema,
  blogPostUpdateSchema,
  contentUploadResponseSchema,
  faqInputSchema,
  faqUpdateSchema,
  reorderSchema,
  showroomInputSchema,
  showroomUpdateSchema,
  testimonialInputSchema,
  testimonialUpdateSchema,
  type BannerInput,
  type BannerUpdateInput,
  type BlogPostInput,
  type BlogPostUpdateInput,
  type FaqInput,
  type FaqUpdateInput,
  type ReorderInput,
  type ShowroomInput,
  type ShowroomUpdateInput,
  type TestimonialInput,
  type TestimonialUpdateInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { slugify } from "../../lib/cars.js";
import { contentImageUpload, processContentImage, removeStoredFile } from "../../lib/uploads.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminContentRouter = Router();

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

function dateInput(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

async function uniqueShowroomSlug(base: string, ignoreId?: string): Promise<string> {
  const root = slugify(base) || "showroom";
  let candidate = root;
  let suffix = 2;
  for (;;) {
    const existing = await prisma.showroom.findUnique({
      where: { slug: candidate },
      select: { id: true }
    });
    if (!existing || existing.id === ignoreId) return candidate;
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
}

async function uniqueBlogSlug(base: string, ignoreId?: string): Promise<string> {
  const root = slugify(base) || "post";
  let candidate = root;
  let suffix = 2;
  for (;;) {
    const existing = await prisma.blogPost.findUnique({
      where: { slug: candidate },
      select: { id: true }
    });
    if (!existing || existing.id === ignoreId) return candidate;
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
}

/* -------------------------------------------------------------------------- */
/* Uploads                                                                    */
/* -------------------------------------------------------------------------- */

adminContentRouter.post(
  "/upload",
  canEdit,
  contentImageUpload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw AppError.badRequest("Choose an image to upload.");
    const stored = await processContentImage(req.file.buffer, req.file.originalname);
    res.status(201).json({ data: contentUploadResponseSchema.parse(stored) });
  })
);

/* -------------------------------------------------------------------------- */
/* Showrooms                                                                  */
/* -------------------------------------------------------------------------- */

adminContentRouter.get(
  "/showrooms",
  asyncHandler(async (_req, res) => {
    const showrooms = await prisma.showroom.findMany({
      orderBy: [{ order: "asc" }, { createdAt: "asc" }]
    });
    res.json({ data: showrooms });
  })
);

adminContentRouter.post(
  "/showrooms",
  canEdit,
  validate({ body: showroomInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as ShowroomInput;
    const slug = await uniqueShowroomSlug(input.slug || input.name);
    const created = await prisma.showroom.create({
      data: {
        name: input.name,
        slug,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        phone: input.phone,
        email: input.email ?? null,
        mapUrl: input.mapUrl ?? null,
        openingHours: input.openingHours,
        isActive: input.isActive,
        order: input.order
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Showroom",
      entityId: created.id,
      after: { name: created.name, slug: created.slug },
      ip: requestIp(req)
    });
    res.status(201).json({ data: created });
  })
);

adminContentRouter.patch(
  "/showrooms/reorder",
  canEdit,
  validate({ body: reorderSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const { ids } = req.body as ReorderInput;
    await prisma.$transaction(
      ids.map((id, index) => prisma.showroom.update({ where: { id }, data: { order: index } }))
    );
    await writeAuditLog({
      userId: user.id,
      action: "REORDER",
      entity: "Showroom",
      after: { ids },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

adminContentRouter.patch(
  "/showrooms/:id",
  canEdit,
  validate({ body: showroomUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as ShowroomUpdateInput;
    const current = await prisma.showroom.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That showroom was not found.");

    const slug =
      input.slug !== undefined && input.slug !== current.slug
        ? await uniqueShowroomSlug(input.slug || current.name, current.id)
        : undefined;

    const updated = await prisma.showroom.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(slug !== undefined ? { slug } : {}),
        ...(input.addressLine1 !== undefined ? { addressLine1: input.addressLine1 } : {}),
        ...(input.addressLine2 !== undefined ? { addressLine2: input.addressLine2 } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.state !== undefined ? { state: input.state } : {}),
        ...(input.pincode !== undefined ? { pincode: input.pincode } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.mapUrl !== undefined ? { mapUrl: input.mapUrl } : {}),
        ...(input.openingHours !== undefined ? { openingHours: input.openingHours } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.order !== undefined ? { order: input.order } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Showroom",
      entityId: updated.id,
      before: { name: current.name, isActive: current.isActive, order: current.order },
      after: { name: updated.name, isActive: updated.isActive, order: updated.order },
      ip: requestIp(req)
    });
    res.json({ data: updated });
  })
);

adminContentRouter.delete(
  "/showrooms/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.showroom.findUnique({
      where: { id },
      include: { _count: { select: { cars: true } } }
    });
    if (!current) throw AppError.notFound("That showroom was not found.");
    if (current._count.cars > 0) {
      throw AppError.badRequest(
        "Move or reassign this showroom's vehicles before deleting it."
      );
    }
    await prisma.showroom.delete({ where: { id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Showroom",
      entityId: id,
      before: { name: current.name },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

/* -------------------------------------------------------------------------- */
/* Banners                                                                    */
/* -------------------------------------------------------------------------- */

adminContentRouter.get(
  "/banners",
  asyncHandler(async (_req, res) => {
    const banners = await prisma.banner.findMany({
      orderBy: [{ placement: "asc" }, { order: "asc" }, { updatedAt: "desc" }]
    });
    res.json({ data: banners });
  })
);

adminContentRouter.post(
  "/banners",
  canEdit,
  validate({ body: bannerInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as BannerInput;
    const created = await prisma.banner.create({
      data: {
        title: input.title,
        subtitle: input.subtitle ?? null,
        imageUrl: input.imageUrl,
        linkUrl: input.linkUrl ?? null,
        placement: input.placement,
        isActive: input.isActive,
        order: input.order,
        startsAt: dateInput(input.startsAt),
        endsAt: dateInput(input.endsAt)
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Banner",
      entityId: created.id,
      after: { title: created.title, placement: created.placement },
      ip: requestIp(req)
    });
    res.status(201).json({ data: created });
  })
);

adminContentRouter.patch(
  "/banners/:id",
  canEdit,
  validate({ body: bannerUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as BannerUpdateInput;
    const current = await prisma.banner.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That banner was not found.");
    const updated = await prisma.banner.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.subtitle !== undefined ? { subtitle: input.subtitle } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.linkUrl !== undefined ? { linkUrl: input.linkUrl } : {}),
        ...(input.placement !== undefined ? { placement: input.placement } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.order !== undefined ? { order: input.order } : {}),
        ...(input.startsAt !== undefined ? { startsAt: dateInput(input.startsAt) } : {}),
        ...(input.endsAt !== undefined ? { endsAt: dateInput(input.endsAt) } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Banner",
      entityId: id,
      before: { title: current.title, isActive: current.isActive },
      after: { title: updated.title, isActive: updated.isActive },
      ip: requestIp(req)
    });
    res.json({ data: updated });
  })
);

adminContentRouter.delete(
  "/banners/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.banner.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That banner was not found.");
    await prisma.banner.delete({ where: { id } });
    await removeStoredFile(current.imageUrl);
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Banner",
      entityId: id,
      before: { title: current.title },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

/* -------------------------------------------------------------------------- */
/* Testimonials                                                               */
/* -------------------------------------------------------------------------- */

adminContentRouter.get(
  "/testimonials",
  asyncHandler(async (_req, res) => {
    const testimonials = await prisma.testimonial.findMany({ orderBy: { order: "asc" } });
    res.json({ data: testimonials });
  })
);

adminContentRouter.post(
  "/testimonials",
  canEdit,
  validate({ body: testimonialInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as TestimonialInput;
    const created = await prisma.testimonial.create({
      data: {
        name: input.name,
        city: input.city,
        rating: input.rating,
        quote: input.quote,
        carName: input.carName ?? null,
        isPublished: input.isPublished,
        order: input.order
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Testimonial",
      entityId: created.id,
      after: { name: created.name, rating: created.rating },
      ip: requestIp(req)
    });
    res.status(201).json({ data: created });
  })
);

adminContentRouter.patch(
  "/testimonials/:id",
  canEdit,
  validate({ body: testimonialUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as TestimonialUpdateInput;
    const current = await prisma.testimonial.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That testimonial was not found.");
    const updated = await prisma.testimonial.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.quote !== undefined ? { quote: input.quote } : {}),
        ...(input.carName !== undefined ? { carName: input.carName } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
        ...(input.order !== undefined ? { order: input.order } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Testimonial",
      entityId: id,
      before: { isPublished: current.isPublished },
      after: { isPublished: updated.isPublished },
      ip: requestIp(req)
    });
    res.json({ data: updated });
  })
);

adminContentRouter.delete(
  "/testimonials/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.testimonial.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That testimonial was not found.");
    await prisma.testimonial.delete({ where: { id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Testimonial",
      entityId: id,
      before: { name: current.name },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

/* -------------------------------------------------------------------------- */
/* FAQs                                                                       */
/* -------------------------------------------------------------------------- */

adminContentRouter.get(
  "/faqs",
  asyncHandler(async (_req, res) => {
    const faqs = await prisma.faq.findMany({ orderBy: [{ category: "asc" }, { order: "asc" }] });
    res.json({ data: faqs });
  })
);

adminContentRouter.post(
  "/faqs",
  canEdit,
  validate({ body: faqInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as FaqInput;
    const created = await prisma.faq.create({
      data: {
        question: input.question,
        answer: input.answer,
        category: input.category,
        order: input.order,
        isPublished: input.isPublished
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "Faq",
      entityId: created.id,
      after: { question: created.question },
      ip: requestIp(req)
    });
    res.status(201).json({ data: created });
  })
);

adminContentRouter.patch(
  "/faqs/:id",
  canEdit,
  validate({ body: faqUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as FaqUpdateInput;
    const current = await prisma.faq.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That FAQ was not found.");
    const updated = await prisma.faq.update({
      where: { id },
      data: {
        ...(input.question !== undefined ? { question: input.question } : {}),
        ...(input.answer !== undefined ? { answer: input.answer } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.order !== undefined ? { order: input.order } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Faq",
      entityId: id,
      before: { isPublished: current.isPublished },
      after: { isPublished: updated.isPublished },
      ip: requestIp(req)
    });
    res.json({ data: updated });
  })
);

adminContentRouter.delete(
  "/faqs/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.faq.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That FAQ was not found.");
    await prisma.faq.delete({ where: { id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Faq",
      entityId: id,
      before: { question: current.question },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

/* -------------------------------------------------------------------------- */
/* Blog posts                                                                 */
/* -------------------------------------------------------------------------- */

adminContentRouter.get(
  "/blog",
  asyncHandler(async (_req, res) => {
    const posts = await prisma.blogPost.findMany({ orderBy: { createdAt: "desc" } });
    res.json({ data: posts });
  })
);

adminContentRouter.post(
  "/blog",
  canEdit,
  validate({ body: blogPostInputSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as BlogPostInput;
    const slug = await uniqueBlogSlug(input.slug || input.title);
    const created = await prisma.blogPost.create({
      data: {
        slug,
        title: input.title,
        excerpt: input.excerpt,
        content: input.content,
        coverImage: input.coverImage,
        author: input.author,
        category: input.category,
        readMinutes: input.readMinutes,
        isPublished: input.isPublished,
        publishedAt: dateInput(input.publishedAt),
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "CREATE",
      entity: "BlogPost",
      entityId: created.id,
      after: { slug: created.slug, title: created.title },
      ip: requestIp(req)
    });
    res.status(201).json({ data: created });
  })
);

adminContentRouter.patch(
  "/blog/:id",
  canEdit,
  validate({ body: blogPostUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const input = req.body as BlogPostUpdateInput;
    const current = await prisma.blogPost.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That post was not found.");

    const slug =
      input.slug !== undefined && input.slug !== current.slug
        ? await uniqueBlogSlug(input.slug || current.title, current.id)
        : undefined;

    const updated = await prisma.blogPost.update({
      where: { id },
      data: {
        ...(slug !== undefined ? { slug } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.coverImage !== undefined ? { coverImage: input.coverImage } : {}),
        ...(input.author !== undefined ? { author: input.author } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.readMinutes !== undefined ? { readMinutes: input.readMinutes } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
        ...(input.publishedAt !== undefined ? { publishedAt: dateInput(input.publishedAt) } : {}),
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {})
      }
    });
    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "BlogPost",
      entityId: id,
      before: { slug: current.slug, isPublished: current.isPublished },
      after: { slug: updated.slug, isPublished: updated.isPublished },
      ip: requestIp(req)
    });
    res.json({ data: updated });
  })
);

adminContentRouter.delete(
  "/blog/:id",
  canEdit,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const id = param(req, "id");
    const current = await prisma.blogPost.findUnique({ where: { id } });
    if (!current) throw AppError.notFound("That post was not found.");
    await prisma.blogPost.delete({ where: { id } });
    await removeStoredFile(current.coverImage);
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "BlogPost",
      entityId: id,
      before: { slug: current.slug, title: current.title },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);
