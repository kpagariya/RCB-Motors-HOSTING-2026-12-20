import { GitCompareArrows, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCompare } from "./compare-context";
import { MAX_COMPARE } from "./compare";
import { useCars } from "../public/api";
import { cn } from "../../lib/utils";

/**
 * Compare tray: slides up from the bottom whenever cars are shortlisted on
 * this device. Hidden on the compare page itself and on vehicle pages,
 * which carry their own compare action and sticky mobile bar.
 */
export function CompareTray() {
  const compare = useCompare();
  const { pathname } = useLocation();
  const query = useCars({
    ids: compare.ids.length > 0 ? compare.ids : ["__none__"],
    pageSize: MAX_COMPARE
  });

  if (compare.count === 0) return null;
  if (pathname === "/compare") return null;
  if (/^\/collection\/[^/]+$/.test(pathname)) return null;

  const byId = new Map((query.data?.items ?? []).map((car) => [car.id, car]));
  const ordered = compare.ids.flatMap((id) => {
    const car = byId.get(id);
    return car ? [car] : [];
  });
  const compareHref =
    ordered.length > 0
      ? `/compare?cars=${ordered.map((car) => car.slug).join(",")}`
      : "/compare";

  return (
    <div
      role="region"
      aria-label="Compare shortlist"
      className="animate-tray-in fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] motion-reduce:animate-none sm:px-5 sm:pb-4"
    >
      <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-white/10 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
        <div className="flex min-w-0 flex-1 items-center gap-2" aria-live="polite">
          {ordered.length > 0
            ? ordered.map((car) => {
                const cover = car.images.find((image) => image.isCover) ?? car.images[0];
                return (
                  <span key={car.id} className="flex min-w-0 items-center gap-2">
                    {cover ? (
                      <img
                        src={cover.thumbnailUrl || cover.url}
                        alt=""
                        width={112}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-14 shrink-0 rounded-lg object-cover"
                      />
                    ) : null}
                    <span className="hidden max-w-32 truncate text-xs font-medium text-foreground sm:block">
                      {car.make} {car.model}
                    </span>
                  </span>
                );
              })
            : compare.ids.map((id) => (
                <span key={id} className="h-10 w-14 shrink-0 animate-pulse rounded-lg bg-surface-raised" />
              ))}
          <span className="shrink-0 text-xs tabular-nums text-muted">
            {compare.count}/{MAX_COMPARE}
          </span>
        </div>
        <Link
          to={compareHref}
          className={cn(
            "inline-flex shrink-0 items-center gap-2 rounded-full bg-gold px-4 py-2.5 text-sm font-semibold text-[#17130a]",
            "transition-colors hover:bg-gold-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
          )}
        >
          <GitCompareArrows aria-hidden="true" className="h-4 w-4" />
          Compare
        </Link>
        <button
          type="button"
          onClick={compare.clear}
          aria-label="Clear compare shortlist"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 text-muted transition-colors hover:border-gold/40 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
