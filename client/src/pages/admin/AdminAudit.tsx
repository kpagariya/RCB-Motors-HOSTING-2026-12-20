import { AlertCircle, ScrollText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { auditLogListSchema } from "@rcbmotors/shared";
import { apiGet } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { AdminEmptyState } from "../../components/admin/AdminEmptyState";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Skeleton } from "../../components/ui/Skeleton";

export function AdminAudit() {
  const query = useQuery({
    queryKey: ["admin", "audit-log"],
    queryFn: () => apiGet("/admin/audit-log", auditLogListSchema),
    staleTime: 15000
  });
  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Team" title="Audit log" description="The latest 200 recorded actions across the admin panel." />
      {query.isPending ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <AdminEmptyState icon={AlertCircle} title="Could not load the audit log" description={query.error instanceof Error ? query.error.message : "Try again shortly."} />
      ) : query.data.length === 0 ? (
        <AdminEmptyState icon={ScrollText} title="No audit entries yet" description="Sign-ins and admin actions will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Who</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Entity</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((entry) => (
                <tr key={entry.id} className="border-b border-border/60 align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">{formatDate(entry.createdAt)}</td>
                  <td className="px-4 py-3">{entry.username ?? "System"}</td>
                  <td className="px-4 py-3 font-medium">{entry.action}</td>
                  <td className="px-4 py-3 text-muted">
                    {entry.entity}
                    {entry.entityId ? <span className="block max-w-[10rem] truncate text-xs">{entry.entityId}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    {entry.meta ? (
                      <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words text-xs text-muted">{JSON.stringify(entry.meta, null, 2)}</pre>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
