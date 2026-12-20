import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CarFront,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  FileText,
  HandCoins,
  MessageSquareText,
  Plus,
  SearchCheck,
  ShieldAlert,
  TrendingUp
} from "lucide-react";
import { Link } from "react-router-dom";
import { dashboardSchema, type Dashboard } from "@rcbmotors/shared";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonVariants } from "../../components/ui/button-variants";
import { useAuth } from "../../features/auth/useAuth";
import { apiGet } from "../../lib/api";
import { formatRupees, indianHour } from "../../lib/format";
import { cn } from "../../lib/utils";

const countCards: Array<{
  key: keyof Dashboard["counts"];
  label: string;
  icon: typeof CarFront;
  tone?: "gold" | "success" | "warning" | "muted";
}> = [
  { key: "totalCars", label: "Total cars", icon: CarFront },
  { key: "available", label: "Available", icon: CheckCircle2, tone: "success" },
  { key: "reserved", label: "Reserved", icon: Clock, tone: "warning" },
  { key: "sold", label: "Sold", icon: CircleDollarSign, tone: "muted" },
  { key: "comingSoon", label: "Coming soon", icon: CalendarClock },
  { key: "newEnquiriesToday", label: "Enquiries today", icon: MessageSquareText, tone: "gold" },
  { key: "newEnquiriesWeek", label: "Enquiries this week", icon: TrendingUp },
  { key: "followUpsDue", label: "Follow-ups due", icon: AlertTriangle, tone: "warning" }
];

function greeting(): string {
  const hour = indianHour();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function CountCard({
  label,
  value,
  icon: Icon,
  tone = "gold"
}: {
  label: string;
  value: number;
  icon: typeof CarFront;
  tone?: "gold" | "success" | "warning" | "muted";
}) {
  return (
    <Card className="border-gold/25 p-4 luxury-inset">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </p>
        <span className="grid h-8 w-8 place-items-center rounded-full border border-gold/25 bg-gold/[0.07]">
          <Icon
            aria-hidden="true"
            className={cn(
              "h-4 w-4",
              tone === "success"
                ? "text-emerald-500"
                : tone === "warning"
                  ? "text-amber-500"
                  : tone === "muted"
                    ? "text-muted"
                    : "text-gold"
            )}
          />
        </span>
      </div>
      <p className="mt-2 font-serif text-[2.6rem] font-medium leading-none tabular-nums text-foreground">
        {value}
      </p>
    </Card>
  );
}

function AlertList({
  title,
  icon: Icon,
  items,
  empty
}: {
  title: string;
  icon: typeof CarFront;
  items: Dashboard["alerts"]["insuranceExpiring"];
  empty: string;
}) {
  return (
    <Card className="border-l-4 border-l-amber-500/70 p-5">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-full border border-amber-500/35 bg-amber-500/10">
          <Icon aria-hidden="true" className="h-4 w-4 text-amber-500" />
        </span>
        <h3 className="font-serif text-lg">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
              <Link
                to={`/admin/inventory/${item.id}/edit`}
                className="min-w-0 truncate text-foreground/85 hover:text-gold"
              >
                <span className="text-xs text-muted">{item.stockId}</span> {item.title}
              </Link>
              <span
                className={cn(
                  "shrink-0 text-xs tabular-nums",
                  item.daysRemaining <= 7 ? "text-red-500" : "text-amber-500"
                )}
              >
                {item.daysRemaining < 0
                  ? `${Math.abs(item.daysRemaining)}d overdue`
                  : item.daysRemaining === 0
                    ? "Today"
                    : `${item.daysRemaining}d`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Colour-coded pill for a stock-age in days: green → gold → amber → red. */
function AgeChip({ days }: { days: number }) {
  const tone =
    days <= 30
      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : days <= 60
        ? "border-gold/35 bg-gold/10 text-gold"
        : days <= 90
          ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
          : "border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-400";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold tabular-nums",
        tone
      )}
    >
      {days}d
    </span>
  );
}

const AGE_BUCKET_TONES = [
  "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  "border-gold/35 bg-gold/10 text-gold",
  "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  "border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-400"
];

/** Gold SVG bar chart of enquiries over the last 14 days. */
function EnquiriesChart({ points }: { points: Dashboard["enquiriesOverTime"] }) {
  const max = Math.max(1, ...points.map((point) => point.count));
  const width = 700;
  const height = 160;
  const baseline = height - 8;
  const slot = width / Math.max(points.length, 1);
  const barWidth = Math.min(28, slot * 0.55);
  const summary = `Enquiries per day, last 14 days. Total ${points.reduce(
    (sum, point) => sum + point.count,
    0
  )}.`;
  return (
    <div className="mt-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-40 w-full"
        role="img"
        aria-label={summary}
      >
        <line
          x1="0"
          y1={baseline}
          x2={width}
          y2={baseline}
          stroke="rgb(255 255 255 / 0.14)"
          strokeWidth="1"
        />
        {points.map((point, index) => {
          const barHeight = Math.max(3, (point.count / max) * (baseline - 14));
          const x = index * slot + (slot - barWidth) / 2;
          return (
            <rect
              key={point.date}
              x={x}
              y={baseline - barHeight}
              width={barWidth}
              height={barHeight}
              rx="3"
              fill={point.count === max && max > 0 ? "#D4A93C" : "rgb(212 169 60 / 0.62)"}
            >
              <title>{`${point.date}: ${point.count} ${point.count === 1 ? "enquiry" : "enquiries"}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-1.5 flex" aria-hidden="true">
        {points.map((point) => (
          <span key={point.date} className="flex-1 text-center text-[0.55rem] text-muted">
            {point.date.slice(8, 10)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const { user } = useAuth();
  const dashboard = useQuery<Dashboard>({
    queryKey: ["admin", "dashboard"],
    queryFn: ({ signal }) => apiGet("/admin/dashboard", dashboardSchema, signal),
    staleTime: 30_000
  });

  if (!user) return null;

  const firstName = user.name.split(/\s+/)[0] ?? user.name;
  const data = dashboard.data;

  return (
    <div className="space-y-7">
      <AdminPageHeader
        eyebrow="Workspace"
        title={`${greeting()}, ${firstName}`}
        description="Live stock, lead flow and the numbers that need attention today."
        actions={
          <>
            <Link
              to="/admin/inventory/new"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <Plus className="h-3.5 w-3.5" />
              Add vehicle
            </Link>
            <Link
              to="/admin/leads"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Open leads
            </Link>
          </>
        }
      />

      {dashboard.isPending ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[6.2rem] w-full rounded-2xl" />
          ))}
        </div>
      ) : dashboard.isError || !data ? (
        <Card className="p-8" role="alert">
          <p className="font-serif text-2xl">The dashboard could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">
            The API did not respond. Refresh the page to try again.
          </p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => void dashboard.refetch()}>
            Try again
          </Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {countCards.map((card) => (
              <CountCard
                key={card.key}
                label={card.label}
                value={data.counts[card.key]}
                icon={card.icon}
                tone={card.tone}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="p-5">
              <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                <CircleDollarSign className="h-3.5 w-3.5 text-gold" />
                Inventory value
              </p>
              <p className="mt-2 font-serif text-3xl font-medium tabular-nums text-gold">
                {formatRupees(data.inventoryValue)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Asking price of all cars in stock, excluding sold.
              </p>
            </Card>

            <Card className="p-5">
              <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                <TrendingUp className="h-3.5 w-3.5 text-gold" />
                Profit this month
              </p>
              {data.profitThisMonth === null ? (
                <>
                  <p className="mt-2 text-2xl font-medium text-muted">Owner only</p>
                  <p className="mt-1 text-xs text-muted">
                    Purchase, expense and sold price are restricted to the owner role.
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 font-serif text-3xl font-medium tabular-nums text-gold">
                    {formatRupees(data.profitThisMonth)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Sold price minus purchase price and recorded expenses.
                  </p>
                </>
              )}
            </Card>

            <Card className="p-5">
              <p className="flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted">
                <Clock className="h-3.5 w-3.5 text-gold" />
                Ageing stock
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {data.ageing.buckets.map((bucket, index) => (
                  <li key={bucket.label} className="flex items-center justify-between gap-3">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold tabular-nums",
                        AGE_BUCKET_TONES[index] ?? AGE_BUCKET_TONES[AGE_BUCKET_TONES.length - 1]
                      )}
                    >
                      {bucket.label}
                    </span>
                    <span className="tabular-nums">
                      {bucket.count} · {formatRupees(bucket.value)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AlertList
              title="Insurance expiring in 30 days"
              icon={ShieldAlert}
              items={data.alerts.insuranceExpiring}
              empty="No policies expire within 30 days."
            />
            <AlertList
              title="Reservations expiring in 3 days"
              icon={AlertTriangle}
              items={data.alerts.reservationsExpiring}
              empty="No reservations expire within 3 days."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Card className="p-5">
              <h3 className="font-serif text-lg">Enquiries over time</h3>
              <p className="text-xs text-muted">Last 14 days</p>
              <EnquiriesChart points={data.enquiriesOverTime} />
            </Card>

            <Card className="p-5">
              <h3 className="font-serif text-lg">Oldest in stock</h3>
              {data.ageing.oldest.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No vehicles in stock.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.ageing.oldest.map((car) => (
                    <li key={car.id} className="flex items-center justify-between gap-3 text-sm">
                      <Link
                        to={`/admin/inventory/${car.id}/edit`}
                        className="min-w-0 truncate hover:text-gold"
                      >
                        <span className="text-xs text-muted">{car.stockId}</span> {car.title}
                      </Link>
                      <AgeChip days={car.daysInStock} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-serif text-lg">Most enquired</h3>
              {data.mostEnquired.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No enquiries yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.mostEnquired.map((car) => (
                    <li key={car.id} className="flex items-center justify-between gap-3 text-sm">
                      <Link to={`/collection/${car.slug}`} target="_blank" className="min-w-0 truncate hover:text-gold">
                        <span className="text-xs text-muted">{car.stockId}</span> {car.title}
                      </Link>
                      <span className="shrink-0 tabular-nums text-muted">{car.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="font-serif text-lg">Most viewed</h3>
              {data.mostViewed.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No views recorded yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.mostViewed.map((car) => (
                    <li key={car.id} className="flex items-center justify-between gap-3 text-sm">
                      <Link to={`/collection/${car.slug}`} target="_blank" className="min-w-0 truncate hover:text-gold">
                        <span className="text-xs text-muted">{car.stockId}</span> {car.title}
                      </Link>
                      <span className="shrink-0 tabular-nums text-muted">{car.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <section aria-labelledby="quick-actions">
            <h3 id="quick-actions" className="font-serif text-xl">
              Quick actions
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { to: "/admin/inventory/new", label: "Add a vehicle", icon: Plus, description: "Create a stock record and upload photos." },
                { to: "/admin/leads", label: "Work the leads", icon: HandCoins, description: "Answer enquiries and set follow-ups." },
                { to: "/admin/content", label: "Update content", icon: FileText, description: "Banners, testimonials, FAQs and journal." },
                { to: "/admin/seo", label: "Tune SEO", icon: SearchCheck, description: "Page titles, descriptions and slugs." }
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.to}
                    to={action.to}
                    className="group rounded-2xl border border-line/10 bg-surface/55 p-4 transition-colors hover:border-gold/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="h-4 w-4 text-gold" />
                      <ArrowUpRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </div>
                    <p className="mt-3 text-sm font-medium">{action.label}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{action.description}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
