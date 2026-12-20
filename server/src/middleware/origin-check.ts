import type { RequestHandler } from "express";
import { env } from "../env.js";
import { AppError } from "../lib/errors.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Extracts the origin host from the request. Checks Origin header first,
 * then falls back to Referer header.
 */
function getOriginHost(req: { headers: { origin?: string | string[]; referer?: string | string[] } }): string | null {
  const origin = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  if (origin) {
    try {
      return new URL(origin).host;
    } catch {
      return null;
    }
  }
  const referer = Array.isArray(req.headers.referer) ? req.headers.referer[0] : req.headers.referer;
  if (referer) {
    try {
      return new URL(referer).host;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Middleware that verifies the Origin (or Referer) host matches PUBLIC_SITE_URL
 * for all mutating requests under /api. In development, also allows the
 * dev client origin (CLIENT_URL).
 *
 * Returns 403 if the origin is missing or doesn't match.
 */
export const verifyOrigin: RequestHandler = (req, res, next) => {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }

  // Skip for non-API routes
  if (!req.path.startsWith("/api")) {
    next();
    return;
  }

  const originHost = getOriginHost(req);
  if (!originHost) {
    next(AppError.forbidden("Missing Origin or Referer header."));
    return;
  }

  const allowedHosts = new Set<string>();
  try {
    allowedHosts.add(new URL(env.PUBLIC_SITE_URL).host);
  } catch {
    // If PUBLIC_SITE_URL is malformed, we can't verify — allow but log
  }

  if (env.NODE_ENV === "development") {
    try {
      allowedHosts.add(new URL(env.CLIENT_URL).host);
    } catch {
      // Ignore malformed CLIENT_URL in dev
    }
  }

  if (!allowedHosts.has(originHost)) {
    next(AppError.forbidden("Request origin not allowed."));
    return;
  }

  next();
};