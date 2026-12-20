import type { Prisma } from "@prisma/client";
import { logger } from "./logger.js";
import { prisma } from "./prisma.js";

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  meta?: Record<string, unknown>;
  ip?: string | null;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "currentpassword",
  "newpassword",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "cookie",
  "phone",
  "buyerphone",
  "mobile",
  "whatsapp"
]);

/** Recursively drops sensitive keys so passwords, tokens and phone numbers are never logged. */
function sanitizeForLog(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeForLog);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) continue;
      out[key] = sanitizeForLog(entry);
    }
    return out;
  }
  return value;
}

function toJsonValue(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(sanitizeForLog(value))) as Prisma.InputJsonValue;
}

/**
 * Writes one audit entry per mutation. `before`/`after` hold a small,
 * JSON-safe summary — never password hashes or full records.
 */
export async function writeAuditLog(input: AuditLogInput): Promise<void> {
  const meta: Record<string, unknown> = {};

  if (input.before !== undefined) meta.before = input.before;
  if (input.after !== undefined) meta.after = input.after;
  if (input.meta) Object.assign(meta, input.meta);

  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        meta: Object.keys(meta).length > 0 ? toJsonValue(meta) : undefined,
        ip: input.ip ?? null
      }
    });
  } catch (error) {
    // A logging failure must not roll back a successful business action.
    logger.error({ err: error, action: input.action, entity: input.entity }, "Audit log write failed");
  }
}

export function requestIp(req: { ip?: string; socket?: { remoteAddress?: string } }): string | null {
  return req.ip ?? req.socket?.remoteAddress ?? null;
}
