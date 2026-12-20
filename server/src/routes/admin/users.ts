import { Router } from "express";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  type CreateUserInput,
  type ResetPasswordInput,
  type UpdateUserInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../../lib/async-handler.js";
import { hashPassword } from "../../lib/auth.js";
import { requestIp, writeAuditLog } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { clearLoginFailures } from "../../lib/login-throttle.js";
import { prisma } from "../../lib/prisma.js";
import { adminUserSelect, serializeUser, userAuditSnapshot } from "../../lib/users.js";
import { requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";

/** Every route in this router is owner-only. */
export const adminUsersRouter = Router();

adminUsersRouter.use(requireRole("OWNER"));

adminUsersRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: adminUserSelect,
      orderBy: { createdAt: "asc" }
    });
    res.json({ data: users.map(serializeUser) });
  })
);

adminUsersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: adminUserSelect
    });
    if (!user) throw AppError.notFound("That user was not found.");
    res.json({ data: serializeUser(user) });
  })
);

adminUsersRouter.post(
  "/",
  validate({ body: createUserSchema }),
  asyncHandler(async (req, res) => {
    const actor = req.user;
    if (!actor) throw AppError.unauthorized("Sign in to continue.");

    const input = req.body as CreateUserInput;

    const created = await prisma.user.create({
      data: {
        username: input.username,
        passwordHash: await hashPassword(input.password),
        name: input.name,
        phone: input.phone ?? null,
        role: "OWNER",
        isActive: true
      },
      select: adminUserSelect
    });

    await writeAuditLog({
      userId: actor.id,
      action: "CREATE",
      entity: "User",
      entityId: created.id,
      after: userAuditSnapshot(created),
      ip: requestIp(req)
    });

    res.status(201).json({ data: serializeUser(created) });
  })
);

adminUsersRouter.patch(
  "/:id",
  validate({ body: updateUserSchema }),
  asyncHandler(async (req, res) => {
    const actor = req.user;
    if (!actor) throw AppError.unauthorized("Sign in to continue.");

    const input = req.body as UpdateUserInput;
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: adminUserSelect
    });
    if (!target) throw AppError.notFound("That user was not found.");

    if (target.id === actor.id && input.isActive === false) {
      throw AppError.badRequest("You cannot deactivate your own account.");
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
      },
      select: adminUserSelect
    });

    await writeAuditLog({
      userId: actor.id,
      action: "UPDATE",
      entity: "User",
      entityId: updated.id,
      before: userAuditSnapshot(target),
      after: userAuditSnapshot(updated),
      ip: requestIp(req)
    });

    res.json({ data: serializeUser(updated) });
  })
);

adminUsersRouter.post(
  "/:id/reset-password",
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    const actor = req.user;
    if (!actor) throw AppError.unauthorized("Sign in to continue.");

    const input = req.body as ResetPasswordInput;
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: { id: true, username: true, role: true }
    });
    if (!target) throw AppError.notFound("That user was not found.");

    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: await hashPassword(input.newPassword),
        tokenVersion: { increment: 1 }
      }
    });

    // A password reset also releases any failed-login lockout.
    clearLoginFailures(target.username);

    await writeAuditLog({
      userId: actor.id,
      action: "RESET_PASSWORD",
      entity: "User",
      entityId: target.id,
      meta: { username: target.username, role: target.role },
      ip: requestIp(req)
    });

    res.json({ data: { success: true } });
  })
);
