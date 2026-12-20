import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  Download,
  Loader2,
  Mail,
  MessageSquareText,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  X
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_TYPE_LABELS,
  NOTIFY_STATUSES,
  NOTIFY_STATUS_LABELS,
  TEST_DRIVE_STATUSES,
  TEST_DRIVE_STATUS_LABELS,
  TEST_DRIVE_VISIT_TYPE_LABELS,
  TEST_DRIVE_VISIT_TYPES,
  formatOwnerCount,
  type LeadItem,
  type LeadListQuery,
  type LeadType,
  type TestDriveVisitType
} from "@rcbmotors/shared";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ConfirmDeleteDialog } from "../../components/admin/ConfirmDeleteDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { WhatsAppIcon } from "../../components/ui/WhatsAppIcon";
import {
  LEAD_TYPE_TABS,
  deleteLead,
  downloadCsv,
  fetchLeads,
  leadsToCsv,
  updateLead,
  useDueFollowUps,
  useLeadSummary,
  useLeads
} from "../../features/leads/api";
import { errorMessage, fieldErrorsFrom } from "../../lib/errors";
import { formatDate, formatRupees, formatTimeSlot } from "../../lib/format";
import { cn } from "../../lib/utils";

const STATUS_LABELS: Record<string, string> = {
  ...LEAD_STATUS_LABELS,
  ...TEST_DRIVE_STATUS_LABELS,
  ...NOTIFY_STATUS_LABELS
};

function statusVariant(status: string): "gold" | "success" | "danger" | "warning" | "muted" {
  if (status === "NEW" || status === "PENDING") return "danger";
  if (status === "WON" || status === "COMPLETED" || status === "NOTIFIED") return "success";
  if (status === "LOST" || status === "CANCELLED") return "muted";
  if (status === "NEGOTIATION" || status === "CONFIRMED") return "warning";
  return "gold";
}

function statusOptionsFor(type: LeadType | "ALL") {
  if (type === "TEST_DRIVE") return TEST_DRIVE_STATUSES.map((value) => [value, STATUS_LABELS[value]] as const);
  if (type === "NOTIFY") return NOTIFY_STATUSES.map((value) => [value, STATUS_LABELS[value]] as const);
  if (type === "ENQUIRY" || type === "SELL") {
    return LEAD_STATUSES.map((value) => [value, STATUS_LABELS[value]] as const);
  }
  return Array.from(
    new Set([...LEAD_STATUSES, ...TEST_DRIVE_STATUSES, ...NOTIFY_STATUSES])
  ).map((value) => [value, STATUS_LABELS[value]] as const);
}

function whatsappLink(phone: string, name: string, carTitle?: string | null) {
  const text = carTitle
    ? `Hello ${name}, this is RCB Motors regarding the ${carTitle}.`
    : `Hello ${name}, this is RCB Motors.`;
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

function leadInterest(item: LeadItem): string {
  if (item.car) return `${item.car.stockId} · ${item.car.title}`;
  if (item.sellCar) {
    return `${item.sellCar.year} ${item.sellCar.make} ${item.sellCar.model}`;
  }
  return "General";
}

function relativeDate(value: string): string {
  return formatDate(value);
}

function LeadRow({
  item,
  active,
  onSelect
}: {
  item: LeadItem;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col gap-2 border-b border-line/10 px-4 py-4 text-left transition-colors last:border-b-0 hover:bg-foreground/[0.03]",
        active && "bg-gold/[0.06]"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate text-sm font-medium text-foreground">
            {!item.isRead ? (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-label="Unread" />
            ) : null}
            {item.name}
            <span className="shrink-0 text-[0.62rem] uppercase tracking-[0.12em] text-muted">
              {LEAD_TYPE_LABELS[item.type]}
            </span>
          </p>
          <p className="mt-1 truncate text-xs text-muted">{leadInterest(item)}</p>
        </div>
        <Badge variant={statusVariant(item.status)} className="shrink-0">
          {STATUS_LABELS[item.status] ?? item.status}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span className="tabular-nums">{item.phone ?? "No phone"}</span>
        <span>{relativeDate(item.createdAt)}</span>
        {item.followUpAt ? (
          <span
            className={cn(
              "inline-flex items-center gap-1",
              new Date(item.followUpAt) <= new Date() ? "text-gold" : ""
            )}
          >
            <CalendarClock className="h-3 w-3" />
            Follow up {relativeDate(item.followUpAt)}
          </span>
        ) : null}
      </div>
    </button>
  );
}

function LeadDetail({
  item,
  onClose,
  onSaved
}: {
  item: LeadItem;
  onClose?: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState(item.status);
  const [notes, setNotes] = useState(item.adminNotes ?? "");
  const [followUp, setFollowUp] = useState(
    item.followUpAt ? item.followUpAt.slice(0, 10) : ""
  );
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(item.status);
    setNotes(item.adminNotes ?? "");
    setFollowUp(item.followUpAt ? item.followUpAt.slice(0, 10) : "");
    setError(null);
  }, [item]);

  const options = statusOptionsFor(item.type);
  const dirty =
    status !== item.status ||
    notes !== (item.adminNotes ?? "") ||
    followUp !== (item.followUpAt ? item.followUpAt.slice(0, 10) : "");

  const save = async (extra: { isRead?: boolean } = {}) => {
    setSaving(true);
    setError(null);
    try {
      await updateLead(item.type, item.id, {
        status,
        adminNotes: notes,
        followUpAt: followUp ? followUp : null,
        ...extra
      });
      toast.success("Lead updated");
      onSaved();
    } catch (caught) {
      const fieldErrors = fieldErrorsFrom(caught);
      setError(
        Object.values(fieldErrors)[0] ??
          errorMessage(caught, "The lead could not be updated.")
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await deleteLead(item.type, item.id);
      toast.success("Lead deleted");
      setConfirmDelete(false);
      onSaved();
      onClose?.();
    } catch (caught) {
      toast.error(errorMessage(caught, "The lead could not be deleted."));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-line/10 p-5">
        <div className="min-w-0">
          <p className="eyebrow">{LEAD_TYPE_LABELS[item.type]}</p>
          <h3 className="mt-1 truncate font-serif text-2xl">{item.name}</h3>
          <p className="mt-1 text-xs text-muted">
            {item.source.replace(/_/g, " ")} · {relativeDate(item.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusVariant(item.status)}>{STATUS_LABELS[item.status]}</Badge>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lead details"
              className="grid h-8 w-8 place-items-center rounded-full border border-line/20 text-muted hover:text-foreground lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div data-nested-scroll className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        <div className="space-y-2 text-sm">
          {item.phone ? (
            <div className="flex flex-wrap items-center gap-2">
              <a href={`tel:${item.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-2 text-gold hover:underline">
                <Phone className="h-3.5 w-3.5" />
                {item.phone}
              </a>
              <a
                href={whatsappLink(item.phone, item.name, item.car?.title)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-3 py-1 text-xs text-gold hover:bg-gold/10"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          ) : null}
          {item.email ? (
            <a href={`mailto:${item.email}`} className="flex items-center gap-2 text-muted hover:text-gold">
              <Mail className="h-3.5 w-3.5" />
              {item.email}
            </a>
          ) : null}
          <p className="flex items-start gap-2 text-muted">
            <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {item.car ? (
                <Link to={`/collection/${item.car.slug}`} className="text-gold hover:underline" target="_blank">
                  {item.car.stockId} · {item.car.title}
                </Link>
              ) : item.sellCar ? (
                <>
                  {item.sellCar.year} {item.sellCar.make} {item.sellCar.model} ·{" "}
                  {item.sellCar.kmsDriven.toLocaleString("en-IN")} km
                  {item.sellCar.ownerCount
                    ? ` · ${formatOwnerCount(item.sellCar.ownerCount)}`
                    : ""}
                  {item.sellCar.city ? ` · ${item.sellCar.city}` : ""}
                  {item.sellCar.expectedPrice
                    ? ` · expects ${formatRupees(item.sellCar.expectedPrice)}`
                    : ""}
                </>
              ) : (
                "General enquiry"
              )}
            </span>
          </p>
          {item.preferredDate ? (
            <p className="flex items-center gap-2 text-muted">
              <CalendarClock className="h-3.5 w-3.5" />
              Test drive requested {formatDate(item.preferredDate)}
              {item.preferredTime ? ` at ${formatTimeSlot(item.preferredTime)}` : ""}
              {item.visitType && (TEST_DRIVE_VISIT_TYPES as readonly string[]).includes(item.visitType)
                ? ` · ${TEST_DRIVE_VISIT_TYPE_LABELS[item.visitType as TestDriveVisitType]}`
                : ""}
              {item.showroomName ? ` · ${item.showroomName}` : ""}
            </p>
          ) : null}
          {item.sellCar && item.sellCar.photos.length > 0 ? (
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-muted">
                Photos from the seller ({item.sellCar.photos.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {item.sellCar.photos.map((url, index) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-lg border border-line/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                    aria-label={`Open seller photo ${index + 1} full size`}
                  >
                    <img
                      src={url}
                      alt={`Seller photo ${index + 1}`}
                      loading="lazy"
                      className="h-16 w-24 object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {item.message ? (
          <div className="rounded-xl border border-line/10 bg-surface-raised/40 p-4">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
              Message
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground/85">
              {item.message}
            </p>
          </div>
        ) : null}

        <div className="space-y-3">
          <Select
            label="Pipeline status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>

          <Input
            label="Follow-up date"
            type="date"
            value={followUp}
            onChange={(event) => setFollowUp(event.target.value)}
            hint="Shown on the dashboard and the due-today list."
          />

          <label className="flex flex-col gap-2">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
              Internal notes
            </span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              placeholder="Call notes, agreed price, next steps…"
              className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm text-foreground outline-none focus:border-gold/60 focus:ring-2 focus:ring-gold/20"
            />
          </label>

          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line/10 p-4">
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <span className="flex items-center gap-1.5 text-xs" aria-live="polite">
          {dirty && !saving ? (
            <>
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gold" />
              <span className="font-semibold text-gold">Unsaved changes</span>
            </>
          ) : null}
        </span>
        {!item.isRead ? (
          <Button
            variant="secondary"
            disabled={saving}
            onClick={() => void save({ isRead: true })}
          >
            Mark read
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className="ml-auto text-red-500 hover:text-red-400"
          disabled={removing}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>

      <ConfirmDeleteDialog
        open={confirmDelete}
        title="Delete this lead?"
        description={`${item.name} and this ${LEAD_TYPE_LABELS[item.type].toLowerCase()} will be permanently deleted.`}
        confirmLabel="Delete lead"
        busy={removing}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}

const LEAD_TYPES: Array<LeadType | "ALL"> = ["ALL", "ENQUIRY", "SELL", "TEST_DRIVE", "NOTIFY"];

function leadTypeFromLocation(pathname: string, search: string): LeadType | "ALL" {
  const param = new URLSearchParams(search).get("type")?.toUpperCase();
  if (param && (LEAD_TYPES as string[]).includes(param)) return param as LeadType | "ALL";
  if (pathname.endsWith("/sell-requests")) return "SELL";
  if (pathname.endsWith("/test-drives")) return "TEST_DRIVE";
  return "ALL";
}

export function AdminLeads() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const [type, setType] = useState<LeadType | "ALL">(() =>
    leadTypeFromLocation(location.pathname, location.search)
  );

  // Sidebar deep links (?type=ENQUIRY) and the dedicated routes switch the tab.
  useEffect(() => {
    setType(leadTypeFromLocation(location.pathname, location.search));
  }, [location.pathname, location.search]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [due, setDue] = useState<"" | "today" | "overdue" | "upcoming" | "any">("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filters: Partial<LeadListQuery> = {
    q: query || undefined,
    status: status || undefined,
    due: due || undefined,
    page,
    pageSize: 25
  };

  const single = useLeads(
    (type === "ALL" ? "ENQUIRY" : type) as LeadType,
    type === "ALL" ? {} : filters
  );
  const enquiries = useLeads("ENQUIRY", { ...filters, pageSize: 100, page: 1 });
  const sells = useLeads("SELL", { ...filters, pageSize: 100, page: 1 });
  const testDrives = useLeads("TEST_DRIVE", { ...filters, pageSize: 100, page: 1 });
  const notifies = useLeads("NOTIFY", { ...filters, pageSize: 100, page: 1 });
  const dueFollowUps = useDueFollowUps();
  const summary = useLeadSummary();

  const merged = useMemo(() => {
    const items = [
      ...(enquiries.data?.items ?? []),
      ...(sells.data?.items ?? []),
      ...(testDrives.data?.items ?? []),
      ...(notifies.data?.items ?? [])
    ];
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [enquiries.data, sells.data, testDrives.data, notifies.data]);

  const allLoading =
    enquiries.isPending || sells.isPending || testDrives.isPending || notifies.isPending;

  const items = type === "ALL" ? merged : (single.data?.items ?? []);
  const loading = type === "ALL" ? allLoading : single.isPending;
  const error = type === "ALL" ? enquiries.error ?? sells.error ?? testDrives.error : single.error;
  const total = type === "ALL" ? merged.length : (single.data?.total ?? 0);
  const totalPages = type === "ALL" ? 1 : (single.data?.totalPages ?? 1);
  const selected = items.find((item) => item.id === selectedId) ?? null;

  // Force-refetch every leads query (lists, summary, due follow-ups) right
  // now — invalidate alone left the click feeling dead with no feedback.
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({ queryKey: ["admin", "leads"] });
      toast.success("Leads refreshed");
    } catch {
      toast.error("Refresh failed — please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQuery(search.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setSearch("");
    setQuery("");
    setStatus("");
    setDue("");
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const types: LeadType[] =
        type === "ALL" ? ["ENQUIRY", "SELL", "TEST_DRIVE", "NOTIFY"] : [type];
      const results = await Promise.all(
        types.map((leadType) =>
          fetchLeads(leadType, {
            q: query || undefined,
            status: status || undefined,
            due: due || undefined,
            page: 1,
            pageSize: 500
          })
        )
      );
      const rows = results.flatMap((result) => result.items);
      rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      downloadCsv(
        `rcb-leads-${new Date().toISOString().slice(0, 10)}.csv`,
        leadsToCsv(rows)
      );
      toast.success(`Exported ${rows.length} ${rows.length === 1 ? "lead" : "leads"}`);
    } catch (caught) {
      toast.error(errorMessage(caught, "The export failed."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Customers"
        title="Leads"
        description="Enquiries, sell requests, test drives and notify requests in one queue."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw
                aria-hidden="true"
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
            <Button size="sm" onClick={() => void exportCsv()} disabled={exporting}>
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.16em] text-muted">Unread</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">
            {summary.data?.unread.total ?? "—"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.16em] text-muted">Follow-ups due</p>
          <p className="mt-1 text-2xl font-medium tabular-nums text-gold">
            {summary.data?.followUpsDue ?? "—"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[0.62rem] uppercase tracking-[0.16em] text-muted">In view</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">{total}</p>
        </Card>
      </div>

      {dueFollowUps.data && dueFollowUps.data.items.length > 0 ? (
        <Card className="border-gold/25 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-gold">
              <AlertCircle className="h-4 w-4" />
              {dueFollowUps.data.items.length} follow-up
              {dueFollowUps.data.items.length === 1 ? "" : "s"} due today or earlier
            </p>
            <button
              type="button"
              onClick={() => {
                setDue("today");
                setPage(1);
              }}
              className="text-xs uppercase tracking-[0.12em] text-gold hover:underline"
            >
              Show due
            </button>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {LEAD_TYPE_TABS.map((tab) => (
          <button
            key={tab.type}
            type="button"
            onClick={() => {
              setType(tab.type);
              setPage(1);
              setSelectedId(null);
            }}
            className={cn(
              "rounded-full border px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] transition-colors",
              type === tab.type
                ? "border-gold bg-gold text-[#17130a]"
                : "border-line/15 text-muted hover:border-gold/40 hover:text-gold"
            )}
          >
            {tab.label}
            {tab.type === "ALL"
              ? ` (${summary.data?.unread.total ?? merged.length})`
              : null}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="border-b border-line/10 p-4">
            <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, phone, email or car"
                  className="h-10 w-full rounded-full border border-line/15 bg-surface-raised/70 pl-9 pr-3 text-sm outline-none focus:border-gold/60"
                />
              </div>
              <Button type="submit" size="sm" className="sm:px-5">
                Search
              </Button>
            </form>

            <div className="mt-3 flex flex-wrap gap-2">
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-9 cursor-pointer rounded-full border border-line/15 bg-surface-raised/70 pl-3 pr-10 text-xs font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
              >
                <option value="">All statuses</option>
                {statusOptionsFor(type).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={due}
                onChange={(event) => {
                  setDue(event.target.value as typeof due);
                  setPage(1);
                }}
                aria-label="Filter by follow-up"
                className="h-9 cursor-pointer rounded-full border border-line/15 bg-surface-raised/70 pl-3 pr-10 text-xs font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
              >
                <option value="">Any follow-up</option>
                <option value="today">Due today</option>
                <option value="overdue">Overdue</option>
                <option value="upcoming">Upcoming</option>
              </select>
              {query || status || due ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-9 rounded-full px-3 text-xs text-muted hover:text-gold"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          {loading ? (
            <div className="space-y-1 p-2" aria-busy="true">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="flex items-center gap-3 border-b border-line/10 px-2 py-4">
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-44 max-w-full" />
                    <Skeleton className="h-3 w-64 max-w-full" />
                  </div>
                  <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
                </div>
              ))}
              <span className="sr-only">Loading leads…</span>
            </div>
          ) : error ? (
            <div className="p-8" role="alert">
              <p className="font-serif text-xl">The lead queue could not be loaded.</p>
              <p className="mt-2 text-sm text-muted">{errorMessage(error, "Please try again.")}</p>
              <Button variant="secondary" className="mt-4" onClick={() => void single.refetch()}>
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            query || status || due ? (
              <div className="p-10 text-center">
                <p className="font-serif text-xl">No leads match those filters.</p>
                <p className="mt-2 text-sm text-muted">
                  Clear the filters or wait for the next enquiry.
                </p>
                <Button variant="secondary" size="sm" className="mt-5" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="p-10 text-center">
                <MessageSquareText aria-hidden="true" className="mx-auto h-6 w-6 text-gold" />
                <p className="mt-3 font-serif text-xl">No enquiries yet.</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
                  No enquiries yet. They will appear here when customers contact you.
                </p>
              </div>
            )
          ) : (
            <>
              <div>
                {items.map((item) => (
                  <LeadRow
                    key={`${item.type}-${item.id}`}
                    item={item}
                    active={selectedId === item.id}
                    onSelect={() => setSelectedId(item.id)}
                  />
                ))}
              </div>
              {type !== "ALL" && totalPages > 1 ? (
                <div className="flex items-center justify-between gap-3 border-t border-line/10 px-4 py-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                  <span className="text-xs tabular-nums text-muted">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              ) : null}
              {type === "ALL" ? (
                <p className="border-t border-line/10 px-4 py-3 text-xs text-muted">
                  Showing the latest {Math.min(items.length, 400)} across all lead types.
                  Choose a tab for full pagination.
                </p>
              ) : null}
            </>
          )}
        </Card>

        <Card className="hidden min-h-[30rem] overflow-hidden lg:block">
          {selected ? (
            <LeadDetail item={selected} onSaved={refresh} />
          ) : (
            <div className="grid h-full place-items-center p-8 text-center">
              <div>
                <MessageSquareText className="mx-auto h-6 w-6 text-gold" />
                <p className="mt-3 font-serif text-xl">Select a lead</p>
                <p className="mt-2 text-sm text-muted">
                  Contact details, the message and the follow-up controls appear here.
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close lead details"
            onClick={() => setSelectedId(null)}
            className="absolute inset-0 bg-black/60"
          />
          <div className="absolute inset-y-0 right-0 w-[min(30rem,94vw)] bg-background">
            <LeadDetail
              item={selected}
              onClose={() => setSelectedId(null)}
              onSaved={refresh}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
