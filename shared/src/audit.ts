import { z } from "zod";
import { isoDateSchema } from "./common.js";

/** One audit-log row as shown in Admin → Audit log. Meta is sanitised server-side. */
export const auditLogEntrySchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  username: z.string().nullable(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string().nullable(),
  meta: z.unknown().nullable(),
  ip: z.string().nullable(),
  createdAt: isoDateSchema
});

export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;

export const auditLogListSchema = z.array(auditLogEntrySchema);
export type AuditLogList = z.infer<typeof auditLogListSchema>;
