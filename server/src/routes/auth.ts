import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  changePasswordSchema,
  loginSchema,
  type ChangePasswordInput,
  type LoginInput
} from "@rcbmotors/shared";
import { asyncHandler } from "../lib/async-handler.js";
import {
  AUTH_COOKIE_NAME,
  clearSessionCookie,
  hashPassword,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifySessionToken
} from "../lib/auth.js";
import { requestIp, writeAuditLog } from "../lib/audit.js";
import { AppError } from "../lib/errors.js";
import {
  clearLoginFailures,
  getLockoutState,
  recordLoginFailure
} from "../lib/login-throttle.js";
import { prisma } from "../lib/prisma.js";
import { adminUserSelect, serializeUser } from "../lib/users.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many sign-in attempts from this network. Please try again in 15 minutes."
      }
    });
  }
});

function accountLockedError(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return new AppError(
    429,
    "ACCOUNT_LOCKED",
    `Too many failed sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    { retryAfterSeconds }
  );
}

authRouter.post(
  "/login",
  loginLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { username, password } = req.body as LoginInput;

    const lockout = getLockoutState(username);
    if (lockout.locked) {
      res.setHeader("Retry-After", String(lockout.retryAfterSeconds));
      throw accountLockedError(lockout.retryAfterSeconds);
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: { ...adminUserSelect, passwordHash: true, tokenVersion: true }
    });

    const passwordMatches = await verifyPassword(password, user?.passwordHash ?? null);

    if (!user || !passwordMatches) {
      await writeAuditLog({
        userId: user?.id ?? null,
        action: "LOGIN_FAILED",
        entity: "User",
        entityId: user?.id ?? null,
        meta: { username },
        ip: requestIp(req)
      });
      const failure = recordLoginFailure(username);
      if (failure.locked) {
        res.setHeader("Retry-After", String(failure.retryAfterSeconds));
        throw accountLockedError(failure.retryAfterSeconds);
      }
      throw AppError.unauthorized("Invalid username or password.");
    }

    if (!user.isActive) {
      await writeAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        entity: "User",
        entityId: user.id,
        meta: { username, reason: "inactive" },
        ip: requestIp(req)
      });
      throw AppError.unauthorized("This account is not active. Contact the owner.");
    }

    clearLoginFailures(username);
    const token = signSessionToken(user.id, user.role, user.tokenVersion);
    setSessionCookie(res, token);

    await writeAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      entity: "User",
      entityId: user.id,
      meta: { username },
      ip: requestIp(req)
    });

    const { passwordHash: _passwordHash, tokenVersion: _tokenVersion, ...safeUser } = user;
    res.json({ data: serializeUser(safeUser) });
  })
);

authRouter.post(
  "/logout",
  asyncHandler(async (_req, res) => {
    clearSessionCookie(res);
    res.json({ data: { success: true } });
  })
);

/**
 * Current session user, or `null` when signed out. This probe runs on
 * every public page load, so it answers 200 + null instead of 401: a 401
 * here is expected for visitors and only adds console/network-error
 * noise (and Lighthouse errors-in-console failures). All other admin
 * routes still return 401 via requireAuth.
 */
authRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.json({ data: null });
      return;
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { ...adminUserSelect, tokenVersion: true }
    });
    if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
      res.json({ data: null });
      return;
    }
    const { tokenVersion: _tokenVersion, ...safeUser } = user;
    res.json({ data: serializeUser(safeUser) });
  })
);

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "Too many password-change attempts. Please try again in 15 minutes."
      }
    });
  }
});

authRouter.post(
  "/change-password",
  requireAuth,
  changePasswordLimiter,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const user = req.user;
    if (!user) throw AppError.unauthorized("Sign in to continue.");

    const { currentPassword, newPassword } = req.body as ChangePasswordInput;

    const record = await prisma.user.findUnique({
      where: { id: user.id },
      select: { passwordHash: true, username: true }
    });
    if (!record) throw AppError.unauthorized("This account is not available.");

    const passwordMatches = await verifyPassword(currentPassword, record.passwordHash);
    if (!passwordMatches) {
      throw AppError.badRequest("Current password is incorrect.");
    }

    if (currentPassword === newPassword) {
      throw AppError.badRequest("Choose a password different from your current one.");
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(newPassword),
        tokenVersion: { increment: 1 }
      }
    });

    await writeAuditLog({
      userId: user.id,
      action: "UPDATE_PASSWORD",
      entity: "User",
      entityId: user.id,
      meta: { username: record.username, self: true },
      ip: requestIp(req)
    });

    // Keep the current session signed in with a fresh cookie (new tokenVersion).
    setSessionCookie(res, signSessionToken(user.id, user.role, updatedUser.tokenVersion));

    res.json({ data: { success: true } });
  })
);

