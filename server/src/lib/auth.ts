import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Response } from "express";
import type { UserRole } from "@rcbmotors/shared";
import { env } from "../env.js";

export const AUTH_COOKIE_NAME = "rcb_session";
export const SESSION_TTL_SECONDS = 8 * 60 * 60;
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

const JWT_ISSUER = "rcb-motors";
const JWT_AUDIENCE = "rcb-motors-admin";

/**
 * A real bcrypt hash used to keep failed-login timings similar when the
 * username does not exist. It never matches a user-supplied password.
 */
const DUMMY_PASSWORD_HASH = "$2a$10$0sHqt66uwd3iqIymvHj.YOpJTK4OHiLlX97fNTPTR92l50mCkWEKi";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    return false;
  }
  return bcrypt.compare(password, hash);
}

export function signSessionToken(userId: string, role: UserRole, tokenVersion: number): string {
  return jwt.sign({ role, tv: tokenVersion }, env.JWT_SECRET, {
    subject: userId,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: SESSION_TTL_SECONDS
  });
}

export interface SessionTokenPayload {
  sub: string;
  role: UserRole;
  tv: number;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    });
    if (typeof payload === "string" || typeof payload.sub !== "string") return null;
    if (payload.role !== "OWNER") {
      return null;
    }
    if (typeof payload.tv !== "number") return null;
    return { sub: payload.sub, role: payload.role, tv: payload.tv };
  } catch {
    return null;
  }
}

const baseCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/"
};

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...baseCookieOptions,
    maxAge: SESSION_TTL_MS
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, baseCookieOptions);
}
