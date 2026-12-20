import type { RequestHandler } from "express";
import type { UserRole } from "@rcbmotors/shared";
import { AUTH_COOKIE_NAME, verifySessionToken } from "../lib/auth.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { adminUserSelect, serializeUser } from "../lib/users.js";

/**
 * Verifies the httpOnly JWT cookie and loads the live user record on every
 * request, so deactivated accounts and role changes take effect immediately.
 * Also validates tokenVersion to invalidate sessions on password change or
 * "log out of all devices".
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(AppError.unauthorized("Sign in to continue."));
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    next(AppError.unauthorized("Your session has expired. Please sign in again."));
    return;
  }

  prisma.user
    .findUnique({ where: { id: payload.sub }, select: { ...adminUserSelect, tokenVersion: true } })
    .then((user) => {
      if (!user || !user.isActive) {
        next(AppError.unauthorized("This account is not available."));
        return;
      }
      if (user.tokenVersion !== payload.tv) {
        next(AppError.unauthorized("Your session has been invalidated. Please sign in again."));
        return;
      }
      req.user = serializeUser(user);
      next();
    })
    .catch(next);
};

export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(AppError.unauthorized("Sign in to continue."));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(AppError.forbidden("Your role does not allow this action."));
      return;
    }
    next();
  };
}
