import { Router, type Request } from "express";
import {
  LEAD_TYPE_STATUSES,
  leadListQuerySchema,
  leadListResponseSchema,
  leadSummarySchema,
  leadUpdateSchema,
  type LeadListQuery,
  type LeadUpdateInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import {
  assertStatus,
  dueFollowUpCount,
  dueFollowUps,
  listLeads,
  serializeEnquiry,
  serializeNotify,
  serializeSellLead,
  serializeTestDrive,
  unreadCounts
} from "../../lib/leads.js";
import { prisma } from "../../lib/prisma.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminLeadsRouter = Router();

const canDelete = requireRole("OWNER");

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw AppError.badRequest(`Missing ${name}.`);
  return value;
}

function actor(req: Request) {
  if (!req.user) throw AppError.unauthorized("Sign in to continue.");
  return req.user;
}

function updateData(input: LeadUpdateInput) {
  return {
    ...(input.status !== undefined ? { status: input.status as never } : {}),
    ...(input.adminNotes !== undefined ? { adminNotes: input.adminNotes } : {}),
    ...(input.followUpAt !== undefined
      ? { followUpAt: input.followUpAt ? new Date(input.followUpAt) : null }
      : {}),
    ...(input.isRead !== undefined ? { isRead: input.isRead } : {})
  };
}

adminLeadsRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [unread, followUpsDue] = await Promise.all([unreadCounts(), dueFollowUpCount()]);
    res.json({
      data: leadSummarySchema.parse({
        unread: { ...unread, total: unread.ENQUIRY + unread.SELL + unread.TEST_DRIVE + unread.NOTIFY },
        followUpsDue
      })
    });
  })
);

adminLeadsRouter.get(
  "/follow-ups/due",
  asyncHandler(async (_req, res) => {
    const items = await dueFollowUps(200);
    res.json({
      data: leadListResponseSchema.parse({
        items,
        total: items.length,
        page: 1,
        pageSize: items.length || 1,
        totalPages: 1
      })
    });
  })
);

adminLeadsRouter.get(
  "/enquiries",
  validate({ query: leadListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as LeadListQuery;
    res.json({ data: leadListResponseSchema.parse(await listLeads("ENQUIRY", query)) });
  })
);

adminLeadsRouter.get(
  "/sell-requests",
  validate({ query: leadListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as LeadListQuery;
    res.json({ data: leadListResponseSchema.parse(await listLeads("SELL", query)) });
  })
);

adminLeadsRouter.get(
  "/test-drives",
  validate({ query: leadListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as LeadListQuery;
    res.json({ data: leadListResponseSchema.parse(await listLeads("TEST_DRIVE", query)) });
  })
);

adminLeadsRouter.get(
  "/notify-requests",
  validate({ query: leadListQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as LeadListQuery;
    res.json({ data: leadListResponseSchema.parse(await listLeads("NOTIFY", query)) });
  })
);

adminLeadsRouter.patch(
  "/enquiries/:id",
  validate({ body: leadUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as LeadUpdateInput;
    assertStatus("ENQUIRY", input.status);

    const current = await prisma.enquiry.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That enquiry was not found.");

    const updated = await prisma.enquiry.update({
      where: { id: current.id },
      data: updateData(input),
      include: { car: { select: { id: true, stockId: true, title: true, slug: true } } }
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "Enquiry",
      entityId: updated.id,
      before: { status: current.status, isRead: current.isRead, followUpAt: current.followUpAt },
      after: {
        status: updated.status,
        isRead: updated.isRead,
        followUpAt: updated.followUpAt
      },
      ip: requestIp(req)
    });

    res.json({ data: serializeEnquiry(updated) });
  })
);

adminLeadsRouter.delete(
  "/enquiries/:id",
  canDelete,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await prisma.enquiry.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That enquiry was not found.");

    await prisma.enquiry.delete({ where: { id: current.id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "Enquiry",
      entityId: current.id,
      before: { name: current.name, status: current.status },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

adminLeadsRouter.patch(
  "/sell-requests/:id",
  validate({ body: leadUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as LeadUpdateInput;
    assertStatus("SELL", input.status);

    const current = await prisma.sellLead.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That sell request was not found.");

    const updated = await prisma.sellLead.update({
      where: { id: current.id },
      data: updateData(input)
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "SellLead",
      entityId: updated.id,
      before: { status: current.status, isRead: current.isRead, followUpAt: current.followUpAt },
      after: { status: updated.status, isRead: updated.isRead, followUpAt: updated.followUpAt },
      ip: requestIp(req)
    });

    res.json({ data: serializeSellLead(updated) });
  })
);

adminLeadsRouter.delete(
  "/sell-requests/:id",
  canDelete,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await prisma.sellLead.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That sell request was not found.");

    await prisma.sellLead.delete({ where: { id: current.id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "SellLead",
      entityId: current.id,
      before: { name: current.name, make: current.make, model: current.model },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

adminLeadsRouter.patch(
  "/test-drives/:id",
  validate({ body: leadUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as LeadUpdateInput;
    assertStatus("TEST_DRIVE", input.status);

    const current = await prisma.testDriveBooking.findUnique({
      where: { id: param(req, "id") }
    });
    if (!current) throw AppError.notFound("That test drive was not found.");

    const updated = await prisma.testDriveBooking.update({
      where: { id: current.id },
      data: updateData(input),
      include: {
        car: { select: { id: true, stockId: true, title: true, slug: true } },
        showroom: { select: { name: true } }
      }
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "TestDriveBooking",
      entityId: updated.id,
      before: { status: current.status, isRead: current.isRead, followUpAt: current.followUpAt },
      after: { status: updated.status, isRead: updated.isRead, followUpAt: updated.followUpAt },
      ip: requestIp(req)
    });

    res.json({ data: serializeTestDrive(updated) });
  })
);

adminLeadsRouter.delete(
  "/test-drives/:id",
  canDelete,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await prisma.testDriveBooking.findUnique({
      where: { id: param(req, "id") }
    });
    if (!current) throw AppError.notFound("That test drive was not found.");

    await prisma.testDriveBooking.delete({ where: { id: current.id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "TestDriveBooking",
      entityId: current.id,
      before: { name: current.name, preferredDate: current.preferredDate },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

adminLeadsRouter.patch(
  "/notify-requests/:id",
  validate({ body: leadUpdateSchema }),
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const input = req.body as LeadUpdateInput;
    assertStatus("NOTIFY", input.status);

    const current = await prisma.notifyRequest.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That notify request was not found.");

    const updated = await prisma.notifyRequest.update({
      where: { id: current.id },
      data: updateData(input),
      include: { car: { select: { id: true, stockId: true, title: true, slug: true } } }
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE",
      entity: "NotifyRequest",
      entityId: updated.id,
      before: { status: current.status, isRead: current.isRead, followUpAt: current.followUpAt },
      after: { status: updated.status, isRead: updated.isRead, followUpAt: updated.followUpAt },
      ip: requestIp(req)
    });

    res.json({ data: serializeNotify(updated) });
  })
);

adminLeadsRouter.delete(
  "/notify-requests/:id",
  canDelete,
  asyncHandler(async (req, res) => {
    const user = actor(req);
    const current = await prisma.notifyRequest.findUnique({ where: { id: param(req, "id") } });
    if (!current) throw AppError.notFound("That notify request was not found.");

    await prisma.notifyRequest.delete({ where: { id: current.id } });
    await writeAuditLog({
      userId: user.id,
      action: "DELETE",
      entity: "NotifyRequest",
      entityId: current.id,
      before: { name: current.name, email: current.email },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);

// Exported for a quick contract sanity check in development.
export const leadStatusOptions = LEAD_TYPE_STATUSES;
