import { Router } from "express";
import { auditLogListSchema } from "@rcbmotors/shared";
import { z } from "zod";
import { asyncHandler } from "../../lib/async-handler.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { prisma } from "../../lib/prisma.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

export const adminAuditRouter = Router();

adminAuditRouter.use(requireRole("OWNER"));

/** Latest 200 audit entries, newest first. */
adminAuditRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const entries = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { user: { select: { username: true } } }
    });
    res.json({
      data: auditLogListSchema.parse(
        entries.map((entry) => ({
          id: entry.id,
          userId: entry.userId,
          username: entry.user?.username ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          meta: entry.meta ?? null,
          ip: entry.ip,
          createdAt: entry.createdAt.toISOString()
        }))
      )
    });
  })
);

const exportAuditSchema = z.object({
  kind: z.string().trim().min(1).max(60),
  count: z.number().int().min(0).max(100000).optional()
});

/** Records a client-side export (e.g. leads CSV download) in the audit log. */
adminAuditRouter.post(
  "/export",
  validate({ body: exportAuditSchema }),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { kind, count } = req.body as z.infer<typeof exportAuditSchema>;
    await writeAuditLog({
      userId: user.id,
      action: "EXPORT",
      entity: "Export",
      meta: { kind, count: count ?? null },
      ip: requestIp(req)
    });
    res.json({ data: { success: true } });
  })
);
