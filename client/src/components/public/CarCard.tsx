import { ArrowRight, ArrowUpRight, GitCompareArrows, Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { CarPublicListItem } from "@rcbmotors/shared";
import { MAX_COMPARE } from "../../features/compare/compare";
import { useCompare } from "../../features/compare/compare-context";
import { useWishlist } from "../../features/wishlist/wishlist-context";
import { formatIndianNumber, formatRupees } from "../../lib/format";
import { cn } from "../../lib/utils";

const DAY_MS = 86_400_000;
const NEW_ARRIVAL_DAYS = 14;
const LOW_KMS_LIMIT = 10_000;

/**
 * One badge per card. Priority merges the AGENTS.md order (SOLD, RESERVED,
 * NEW ARRIVAL, LOW KMS) with the Phase 5 PRICE DROPPED signal, derived
 * server-side from real price history.
 */
function badgeFor(car: CarPublicListItem): string | null {
  if (car.status === "SOLD") return "SOLD";
  if (car.status === "RESERVED") return "RESERVED";
  if (car.hasPriceDropped) return "PRICE DROPPED";
  const age = Date.now() - new Date(car.createdAt).getTime();
  if (age >= 0 && age <= NEW_ARRIVAL_DAYS * DAY_MS) return "NEW ARRIVAL";
  if (car.kmsDriven < LOW_KMS_LIMIT) return "LOW KMS";
  return null;
}

function FuelLabel({ fuelType }: { fuelType: string }) {
  return <>{fuelType.charAt(0) + fuelType.slice(1).toLowerCase()}</>;
}

/**
 * Card cover. Width/height state the 4:3 ratio so the browser reserves
 * space before the image arrives (the aspect-[4/3] shell does the same in
 * CSS). srcset offers the 640px thumbnail alongside the 1600px original —
 * the two sizes the upload pipeline writes — so small viewports download
 * the smaller file. `eager` is for the first row, which sits above the fold.
 */
function Cover({
  car,
  variant,
  eager = false
}: {
  car: CarPublicListItem;
  variant: "grid" | "list";
  eager?: boolean;
}) {
  const cover =
    car.images.find((image) => image.isCover) ?? car.images[0] ?? null;
  const second = cover ? (car.images.find((image) => image.id !== cover.id) ?? null) : null;
  if (!cover) {
    return (
      <div className="grid h-full w-full place-items-center bg-surface-raised">
        <img src="/brand/logo-on-light.png" alt="RCB Motors" width={1500} height={529} className="h-12 w-auto opacity-60 dark:hidden" draggable={false} />
        <img src="/brand/logo-on-dark.png" alt="RCB Motors" width={1500} height={529} className="hidden h-12 w-auto opacity-60 dark:block" draggable={false} />
      </div>
    );
  }
  const srcSetFor = (image: CarPublicListItem["images"][number]) =>
    image.thumbnailUrl && image.thumbnailUrl !== image.url
      ? `${image.thumbnailUrl} 640w, ${image.url} 1600w`
      : undefined;
  const sizes =
    variant === "grid"
      ? "(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw"
      : "(min-width: 1024px) 256px, (min-width: 640px) 224px, 100vw";
  return (
    <>
      <img
        src={cover.url}
        srcSet={srcSetFor(cover)}
        sizes={sizes}
        width={800}
        height={600}
        alt={cover.alt || car.title}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        draggable={false}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 group-focus-within:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-within:scale-100"
      />
      {second ? (
        <img
          src={second.url}
          srcSet={srcSetFor(second)}
          sizes={sizes}
          width={800}
          height={600}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:scale-105 group-hover:opacity-100 group-focus-within:scale-105 group-focus-within:opacity-100 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-within:scale-100"
        />
      ) : null}
    </>
  );
}

export function CarCard({
  car,
  variant = "grid",
  eager = false
}: {
  car: CarPublicListItem;
  variant?: "grid" | "list";
  /** Load the cover eagerly (first row / above the fold) instead of lazy. */
  eager?: boolean;
}) {
  const badge = badgeFor(car);
  const wishlist = useWishlist();
  const saved = wishlist.has(car.id);
  const compare = useCompare();
  const inCompare = compare.has(car.id);
  // Replay the heart pop only when the car becomes saved, not on mount.
  const wasSaved = useRef(saved);
  const [popKey, setPopKey] = useState(0);
  useEffect(() => {
    if (saved && !wasSaved.current) setPopKey((key) => key + 1);
    wasSaved.current = saved;
  }, [saved]);

  const toggleCompare = () => {
    const status = compare.toggle(car.id);
    if (status === "full") {
      toast.error(`You can compare up to ${MAX_COMPARE} cars. Remove one first.`);
    } else if (status === "added") {
      toast.success("Added to compare.");
    }
  };

  const content = (
    <>
      <div
        className={cn(
          "relative overflow-hidden bg-surface-raised",
          variant === "grid" ? "aspect-[4/3]" : "aspect-[4/3] w-full sm:w-56 sm:shrink-0 lg:w-64"
        )}
      >
        <Cover car={car} variant={variant} eager={eager} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/10"
        />
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {badge ? (
            <span className="rounded-full bg-gold px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#17130a]">
              {badge}
            </span>
          ) : null}
          {car.isFeatured ? (
            <span className="relative inline-flex overflow-hidden rounded-full border border-gold/50 bg-black/55 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-gold backdrop-blur">
              Featured
              <span
                aria-hidden="true"
                className="animate-badge-shine pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-white/35 to-transparent motion-reduce:animate-none"
              />
            </span>
          ) : null}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-3 flex translate-y-2 justify-center opacity-0 transition-[opacity,transform] duration-300 ease-out group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-none"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-[0.66rem] font-medium uppercase tracking-[0.12em] text-white backdrop-blur">
            View details
            <ArrowRight className="h-3.5 w-3.5 text-gold" />
          </span>
        </span>
      </div>

      <div className={cn("flex flex-1 flex-col p-5", variant === "list" && "justify-center")}>
        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-gold">
          {car.make}
        </p>
        <h3 className="mt-1.5 font-serif text-[1.15rem] leading-snug text-foreground [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2] overflow-hidden">
          {car.title}
        </h3>
        <p className="mt-2 text-[0.78rem] tabular-nums tracking-wide text-muted">
          {car.yearOfManufacture} | {formatIndianNumber(car.kmsDriven)} kms |{" "}
          <FuelLabel fuelType={car.fuelType} />
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <p className="flex flex-wrap items-baseline gap-x-2">
            {car.hasPriceDropped && car.previousPrice ? (
              <span className="text-sm tabular-nums text-muted line-through">
                {formatRupees(car.previousPrice)}
              </span>
            ) : null}
            <span className="font-serif text-[1.3rem] leading-none tabular-nums text-gold">
              {formatRupees(car.price)}
            </span>
          </p>
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-gold transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-within:-translate-y-0.5 group-focus-within:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 motion-reduce:group-focus-within:translate-x-0 motion-reduce:group-focus-within:translate-y-0"
          >
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={cn(
        "luxury-inset group relative flex h-full overflow-hidden rounded-2xl border border-gold/15 bg-surface shadow-lift transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-gold/35 focus-within:border-gold/35 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        variant === "grid" ? "flex-col" : "flex-col sm:flex-row"
      )}
    >
      {/* No aria-label here: the visible title/meta/price text IS the accessible name (WCAG label-in-name). */}
      <Link
        to={`/collection/${car.slug}`}
        className={cn(
          "flex flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/70",
          variant === "grid" ? "flex-col" : "flex-col sm:flex-row"
        )}
      >
        {content}
      </Link>
      <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleCompare}
          aria-pressed={inCompare}
          aria-label={inCompare ? `Remove ${car.title} from compare` : `Add ${car.title} to compare`}
          className={cn(
            "grid h-11 w-11 place-items-center rounded-full border backdrop-blur transition-[transform,background-color,border-color,color] duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100",
            inCompare
              ? "border-gold/60 bg-gold text-[#17130a]"
              : "border-white/15 bg-black/45 text-white hover:border-gold/50 hover:text-gold"
          )}
        >
          <GitCompareArrows aria-hidden="true" className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => wishlist.toggle(car.id)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${car.title} from wishlist` : `Save ${car.title} to wishlist`}
          className={cn(
            "grid h-11 w-11 place-items-center rounded-full border backdrop-blur transition-[transform,background-color,border-color,color] duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100",
            saved
              ? "border-gold/60 bg-gold text-[#17130a]"
              : "border-white/15 bg-black/45 text-white hover:border-gold/50 hover:text-gold"
          )}
        >
          <span key={popKey} className={popKey > 0 ? "animate-heart-pop motion-reduce:animate-none" : undefined}>
            <Heart aria-hidden="true" className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
          </span>
        </button>
      </div>
    </div>
  );
}
