import { useQuery } from "@tanstack/react-query";
import {
  leadItemSchema,
  leadListResponseSchema,
  leadSummarySchema,
  successSchema,
  type LeadItem,
  type LeadListQuery,
  type LeadListResponse,
  type LeadSummary,
  type LeadType,
  type LeadUpdateInput
} from "@rcbmotors/shared";
import { apiDelete, apiGet, apiPatch } from "../../lib/api";

const ENDPOINTS: Record<LeadType, string> = {
  ENQUIRY: "enquiries",
  SELL: "sell-requests",
  TEST_DRIVE: "test-drives",
  NOTIFY: "notify-requests"
};

export const LEAD_TYPE_TABS: Array<{ type: LeadType | "ALL"; label: string }> = [
  { type: "ALL", label: "All" },
  { type: "ENQUIRY", label: "Enquiries" },
  { type: "SELL", label: "Sell requests" },
  { type: "TEST_DRIVE", label: "Test drives" },
  { type: "NOTIFY", label: "Notify" }
];

export function leadQueryString(query: Partial<LeadListQuery>): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.source) params.set("source", query.source);
  if (query.due) params.set("due", query.due);
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.sort) params.set("sort", query.sort);
  if (query.order) params.set("order", query.order);
  const value = params.toString();
  return value ? `?${value}` : "";
}

export async function fetchLeads(
  type: LeadType,
  query: Partial<LeadListQuery> = {},
  signal?: AbortSignal
): Promise<LeadListResponse> {
  return apiGet(
    `/admin/leads/${ENDPOINTS[type]}${leadQueryString(query)}`,
    leadListResponseSchema,
    signal
  );
}

export function useLeads(type: LeadType, query: Partial<LeadListQuery>) {
  return useQuery<LeadListResponse>({
    queryKey: ["admin", "leads", type, query],
    queryFn: ({ signal }) => fetchLeads(type, query, signal)
  });
}

export function useLeadSummary() {
  return useQuery<LeadSummary>({
    queryKey: ["admin", "leads", "summary"],
    queryFn: ({ signal }) => apiGet("/admin/leads/summary", leadSummarySchema, signal),
    staleTime: 30_000,
    refetchInterval: 60_000
  });
}

export function useDueFollowUps() {
  return useQuery<LeadListResponse>({
    queryKey: ["admin", "leads", "due"],
    queryFn: ({ signal }) =>
      apiGet("/admin/leads/follow-ups/due", leadListResponseSchema, signal)
  });
}

export function updateLead(
  type: LeadType,
  id: string,
  input: LeadUpdateInput
): Promise<LeadItem> {
  return apiPatch(`/admin/leads/${ENDPOINTS[type]}/${id}`, input, leadItemSchema);
}

export function deleteLead(type: LeadType, id: string): Promise<{ success: true }> {
  return apiDelete(`/admin/leads/${ENDPOINTS[type]}/${id}`, successSchema);
}

/* -------------------------------------------------------------------------- */
/* CSV                                                                        */
/* -------------------------------------------------------------------------- */

const CSV_HEADERS = [
  "Type",
  "Name",
  "Mobile",
  "Email",
  "Car",
  "Source",
  "Status",
  "Message",
  "Follow-up",
  "Created",
  "Test drive when",
  "Visit",
  "Showroom / City"
];

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

export function leadsToCsv(items: LeadItem[]): string {
  const rows = items.map((item) =>
    [
      item.type,
      item.name,
      item.phone ?? "",
      item.email ?? "",
      item.car ? `${item.car.stockId} ${item.car.title}` : item.sellCar
        ? `${item.sellCar.year} ${item.sellCar.make} ${item.sellCar.model}`
        : "",
      item.source,
      item.status,
      item.message ?? "",
      item.followUpAt ?? "",
      item.createdAt,
      item.preferredDate
        ? `${item.preferredDate.slice(0, 10)} ${item.preferredTime ?? ""}`.trim()
        : "",
      item.visitType ?? "",
      item.showroomName ?? item.sellCar?.city ?? ""
    ]
      .map(csvCell)
      .join(",")
  );
  return [CSV_HEADERS.map(csvCell).join(","), ...rows].join("\r\n");
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
