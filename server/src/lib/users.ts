import type { Prisma } from "@prisma/client";
import type { AuthUser } from "@rcbmotors/shared";

export const adminUserSelect = {
  id: true,
  username: true,
  name: true,
  role: true,
  phone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.UserSelect;

export type AdminUserRecord = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;

export function serializeUser(user: AdminUserRecord): AuthUser {
  return {
    ...user,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString()
  };
}

/** Audit-safe snapshot: no hashes, phone numbers, or timestamps that change on every write. */
export function userAuditSnapshot(user: AdminUserRecord) {
  return {
    username: user.username,
    name: user.name,
    role: user.role,
    isActive: user.isActive
  };
}
