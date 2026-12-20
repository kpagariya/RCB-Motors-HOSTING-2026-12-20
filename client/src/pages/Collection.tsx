import {
  ChevronDown,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BODY_TYPES,
  BODY_TYPE_LABELS,
  formatOwnerCount,
  FUEL_TYPES,
  FUEL_TYPE_LABELS,
  TRANSMISSIONS,
  TRANSMISSION_LABELS,
  type BodyType,
  type CarSortField,
  type FuelType,
  type Transmission
} from "@rcbmotors/shared";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE_OUT } from "../components/motion/motion";
import { CarCard } from "../components/public/CarCard";
import { GoldRibbon } from "../components/public/GoldRibbon";
import { Button } from "../components/ui/Button";
import { CarCardSkeleton } from "../components/ui/Skeleton";
import { useCarFilters, useCars } from "../features/public/api";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { lockPageScroll, unlockPageScroll } from "../hooks/useLenis";
import { useWishlist } from "../features/wishlist/wishlist-context";
import { usePageSeoEntry } from "../lib/documentMeta";
import { usePageSeo } from "../features/public/api";
import { formatIndianNumber, formatPriceCompact, formatRupees, indianDateTimeParts, priceCeilingFromEmi } from "../lib/format";
import { cn } from "../lib/utils";

const PAGE_SIZE = 12;
const KMS_MAX = 100_000;

interface Filters {
  q: string;
  makes: string[];
  models: string[];
  bodyTypes: BodyType[];
  fuelTypes: FuelType[];
  transmissions: Transmission[];
  colours: string[];
  ownerCounts: number[];
  yearMin: string;
  yearMax: string;
  priceMin: string;
  priceMax: string;
  kmsMax: number;
}

const EMPTY_FILTERS: Filters = {
  q: "",
  makes: [],
  models: [],
  bodyTypes: [],
  fuelTypes: [],
  transmissions: [],
  colours: [],
  ownerCounts: [],
  yearMin: "",
  yearMax: "",
  priceMin: "",
  priceMax: "",
  kmsMax: KMS_MAX
};

const PRICE_BANDS: Array<{ label: string; min: string; max: string }> = [
  { label: "Under 10L", min: "", max: "1000000" },
  { label: "10–25L", min: "1000000", max: "2500000" },
  { label: "25–50L", min: "2500000", max: "5000000" },
  { label: "50L–1Cr", min: "5000000", max: "10000000" },
  { label: "1Cr+", min: "10000000", max: "" }
];

function readFilters(params: URLSearchParams): Filters {
  const list = (key: string) =>
    (params.get(key) ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  const kms = Number(params.get("kmsMax"));
  return {
    q: params.get("q") ?? "",
    makes: list("makes"),
    models: list("models"),
    bodyTypes: list("bodyTypes") as BodyType[],
    fuelTypes: list("fuelTypes") as FuelType[],
    transmissions: list("transmissions") as Transmission[],
    colours: list("colours"),
    ownerCounts: list("ownerCounts")
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isInteger(value) && value >= 1 && value <= 10),
    yearMin: params.get("yearMin") ?? "",
    yearMax: params.get("yearMax") ?? "",
    priceMin: params.get("priceMin") ?? "",
    priceMax: params.get("priceMax") ?? "",
    kmsMax: Number.isFinite(kms) && kms > 0 ? kms : KMS_MAX
  };
}

function toggle<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function Accordion({
  title,
  children,
  defaultOpen = false
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = `filter-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="border-b border-white/10 py-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[0.78rem] font-medium uppercase tracking-[0.14em] text-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
      >
        {title}
        <ChevronDown
          aria-hidden="true"
          className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open ? "rotate-180" : "")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="content"
            id={id}
            className="mt-4"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function CheckOption({
  label,
  count,
  checked,
  onChange
}: {
  label: string;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 py-1.5 text-sm text-foreground/80">
      <input type="checkbox" checked={checked} onChange={onChange} className="shrink-0" />
      <span className="flex-1">{label}</span>
      {typeof count === "number" ? (
        <span className="text-xs tabular-nums text-muted">{count}</span>
      ) : null}
    </label>
  );
}

const numberInputClass =
  "mt-1 h-11 w-full rounded-lg border border-white/10 bg-surface-raised px-3 text-sm tabular-nums text-foreground outline-none transition-[border-color,box-shadow] duration-200 focus:border-gold/60 focus:ring-2 focus:ring-gold/25";

interface FilterPanelProps {
  pending: Filters;
  setPending: (next: Filters) => void;
  makes: Array<{ make: string; count: number }>;
  models: Array<{ make: string; model: string; count: number }>;
  bodyCounts: Map<string, number>;
  fuelCounts: Map<string, number>;
  transmissionCounts: Map<string, number>;
  colours: Array<{ colour: string; count: number }>;
  ownerOptions: Array<{ value: number; label: string; count: number }>;
  onApply: (filters?: Filters) => void;
  onClear: () => void;
}

function FilterPanel({
  pending,
  setPending,
  makes,
  models,
  bodyCounts,
  fuelCounts,
  transmissionCounts,
  colours,
  ownerOptions,
  onApply,
  onClear
}: FilterPanelProps) {
  const uid = useId();
  const searchId = `${uid}-search`;
  const [search, setSearch] = useState(pending.q);
  const [error, setError] = useState("");

  // Budget / EMI search state (converted to a price ceiling on demand).
  const [budgetMode, setBudgetMode] = useState<"budget" | "emi">("budget");
  const [budget, setBudget] = useState("");
  const [emi, setEmi] = useState("45000");
  const [downPayment, setDownPayment] = useState("500000");
  const [tenureYears, setTenureYears] = useState(5);
  const [rate, setRate] = useState("9.5");

  useEffect(() => {
    setSearch(pending.q);
  }, [pending.q]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const next = { ...pending, q: search.trim() };
    setPending(next);
    onApply(next);
  };

  const handleApply = () => {
    if (pending.priceMin && pending.priceMax && Number(pending.priceMin) > Number(pending.priceMax)) {
      setError("Minimum price cannot be higher than the maximum price.");
      return;
    }
    if (pending.yearMin && pending.yearMax && Number(pending.yearMin) > Number(pending.yearMax)) {
      setError("Minimum year cannot be later than the maximum year.");
      return;
    }
    setError("");
    onApply(pending);
  };

  const applyBudgetCeiling = () => {
    const value = Number(budget);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a total budget above zero to use budget search.");
      return;
    }
    setError("");
    setPending({ ...pending, priceMin: "", priceMax: String(Math.floor(value)) });
  };

  const emiCeiling = priceCeilingFromEmi({
    monthlyEmi: Number(emi) || 0,
    downPayment: Number(downPayment) || 0,
    annualRatePercent: Number(rate) || 0,
    tenureMonths: tenureYears * 12
  });

  const applyEmiCeiling = () => {
    if (emiCeiling <= 0) {
      setError("Enter a monthly EMI above zero to calculate a budget.");
      return;
    }
    setError("");
    setPending({ ...pending, priceMin: "", priceMax: String(emiCeiling) });
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl">Filter by</h2>
        <button
          type="button"
          onClick={onClear}
          className="text-[0.7rem] uppercase tracking-[0.12em] text-muted transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          Clear all
        </button>
      </div>

      <form onSubmit={submitSearch} className="mt-4">
        <label htmlFor={searchId} className="sr-only">
          Search by Brand, Model or Keyword
        </label>
        <div className="flex h-12 items-center gap-2 rounded-full border border-white/10 bg-surface-raised px-3 focus-within:border-gold/60 focus-within:ring-2 focus-within:ring-gold/25">
          <Search aria-hidden="true" className="h-4 w-4 text-muted" />
          <input
            id={searchId}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by Brand, Model or Keyword"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted/70"
          />
          <button
            type="submit"
            aria-label="Search"
            className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <Search aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </form>

      <div className="mt-2">
        <Accordion title="Brand" defaultOpen>
          {makes.length === 0 ? (
            <p className="text-sm text-muted">No brands in stock.</p>
          ) : (
            makes.map((item) => (
              <CheckOption
                key={item.make}
                label={item.make}
                count={item.count}
                checked={pending.makes.includes(item.make)}
                onChange={() =>
                  setPending({
                    ...pending,
                    makes: toggle(pending.makes, item.make),
                    models: []
                  })
                }
              />
            ))
          )}
        </Accordion>

        <Accordion title="Model">
          <p className="mb-2 text-xs leading-relaxed text-muted">
            {pending.makes.length > 0
              ? `Models for ${pending.makes.join(", ")}. Changing brand resets model choices.`
              : "Select a brand to narrow models, or pick from every model in stock."}
          </p>
          {models.length === 0 ? (
            <p className="text-sm text-muted">No models match.</p>
          ) : (
            models.map((item) => {
              const key = `${item.make}-${item.model}`;
              return (
                <CheckOption
                  key={key}
                  label={pending.makes.length > 1 ? `${item.make} ${item.model}` : item.model}
                  count={item.count}
                  checked={pending.models.includes(item.model)}
                  onChange={() =>
                    setPending({ ...pending, models: toggle(pending.models, item.model) })
                  }
                />
              );
            })
          )}
        </Accordion>

        <Accordion title="Body Type">
          {BODY_TYPES.map((value) => (
            <CheckOption
              key={value}
              label={BODY_TYPE_LABELS[value]}
              count={bodyCounts.get(value)}
              checked={pending.bodyTypes.includes(value)}
              onChange={() =>
                setPending({ ...pending, bodyTypes: toggle(pending.bodyTypes, value) })
              }
            />
          ))}
        </Accordion>

        <Accordion title="Fuel Type">
          {FUEL_TYPES.map((value) => (
            <CheckOption
              key={value}
              label={FUEL_TYPE_LABELS[value]}
              count={fuelCounts.get(value)}
              checked={pending.fuelTypes.includes(value)}
              onChange={() =>
                setPending({ ...pending, fuelTypes: toggle(pending.fuelTypes, value) })
              }
            />
          ))}
        </Accordion>

        <Accordion title="Transmission">
          {TRANSMISSIONS.map((value) => (
            <CheckOption
              key={value}
              label={TRANSMISSION_LABELS[value]}
              count={transmissionCounts.get(value)}
              checked={pending.transmissions.includes(value)}
              onChange={() =>
                setPending({
                  ...pending,
                  transmissions: toggle(pending.transmissions, value)
                })
              }
            />
          ))}
        </Accordion>

        <Accordion title="Year">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">
              Minimum
              <input
                type="number"
                inputMode="numeric"
                min={1990}
                max={Number(indianDateTimeParts(new Date()).year)}
                value={pending.yearMin}
                onChange={(event) => setPending({ ...pending, yearMin: event.target.value })}
                className={numberInputClass}
              />
            </label>
            <label className="text-xs text-muted">
              Maximum
              <input
                type="number"
                inputMode="numeric"
                min={1990}
                max={Number(indianDateTimeParts(new Date()).year)}
                value={pending.yearMax}
                onChange={(event) => setPending({ ...pending, yearMax: event.target.value })}
                className={numberInputClass}
              />
            </label>
          </div>
        </Accordion>

        <Accordion title="Price Range">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick price bands">
            {PRICE_BANDS.map((band) => {
              const active = pending.priceMin === band.min && pending.priceMax === band.max;
              return (
                <button
                  key={band.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setPending({ ...pending, priceMin: band.min, priceMax: band.max })
                  }
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                    active
                      ? "border-gold bg-gold font-semibold text-[#17130a]"
                      : "border-white/10 text-muted hover:border-gold/40 hover:text-gold"
                  )}
                >
                  {band.label}
                </button>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">
              Minimum (₹)
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={pending.priceMin}
                onChange={(event) => setPending({ ...pending, priceMin: event.target.value })}
                className={numberInputClass}
              />
            </label>
            <label className="text-xs text-muted">
              Maximum (₹)
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={pending.priceMax}
                onChange={(event) => setPending({ ...pending, priceMax: event.target.value })}
                className={numberInputClass}
              />
            </label>
          </div>
          {(pending.priceMin || pending.priceMax) && (
            <p className="mt-2 text-xs tabular-nums text-muted">
              {pending.priceMin ? formatRupees(Number(pending.priceMin)) : "No minimum"} —{" "}
              {pending.priceMax ? formatRupees(Number(pending.priceMax)) : "No maximum"}
            </p>
          )}
        </Accordion>

        <Accordion title="Search by budget or EMI">
          <div className="flex gap-2" role="group" aria-label="Budget search mode">
            {(["budget", "emi"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={budgetMode === mode}
                onClick={() => setBudgetMode(mode)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  budgetMode === mode
                    ? "border-gold bg-gold font-semibold text-[#17130a]"
                    : "border-white/10 text-muted hover:border-gold/40 hover:text-gold"
                )}
              >
                {mode === "budget" ? "Total budget" : "Monthly EMI"}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={budgetMode}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
          {budgetMode === "budget" ? (
            <div className="mt-3">
              <label className="text-xs text-muted">
                Total budget (₹)
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  placeholder="e.g. 5000000"
                  className={numberInputClass}
                />
              </label>
              <button
                type="button"
                onClick={applyBudgetCeiling}
                className="mt-3 w-full rounded-full border border-gold/50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-gold transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                Use this budget
              </button>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Sets the maximum price. Press Apply filters to search.
              </p>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs text-muted">
                Monthly EMI (₹)
                <input type="number" inputMode="numeric" min={0} value={emi} onChange={(e) => setEmi(e.target.value)} className={numberInputClass} />
              </label>
              <label className="text-xs text-muted">
                Down payment (₹)
                <input type="number" inputMode="numeric" min={0} value={downPayment} onChange={(e) => setDownPayment(e.target.value)} className={numberInputClass} />
              </label>
              <label className="text-xs text-muted">
                Tenure
                <select value={tenureYears} onChange={(e) => setTenureYears(Number(e.target.value))} className={cn(numberInputClass, "cursor-pointer pr-11 font-medium hover:border-gold/50")}>
                  <option value={3}>3 years</option>
                  <option value={5}>5 years</option>
                  <option value={7}>7 years</option>
                </select>
              </label>
              <label className="text-xs text-muted">
                Rate (% p.a.)
                <input type="number" inputMode="decimal" step="0.1" min={0} value={rate} onChange={(e) => setRate(e.target.value)} className={numberInputClass} />
              </label>
              <div className="col-span-2">
                <p className="text-xs text-muted">
                  Indicative ceiling:{" "}
                  <span className="font-medium tabular-nums text-gold">
                    {emiCeiling > 0 ? `${formatPriceCompact(emiCeiling)} (${formatRupees(emiCeiling)})` : "—"}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={applyEmiCeiling}
                  className="mt-2 w-full rounded-full border border-gold/50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-gold transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                >
                  Use this EMI budget
                </button>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Indicative only, before lender approval. Press Apply filters to search.
                </p>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </Accordion>

        <Accordion title="KM">
          <input
            type="range"
            min={0}
            max={KMS_MAX}
            step={5000}
            value={pending.kmsMax}
            onChange={(event) =>
              setPending({ ...pending, kmsMax: Number(event.target.value) })
            }
            aria-label="Maximum kilometres driven"
            className="w-full accent-gold"
          />
          <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-muted">
            <span>0</span>
            <span>
              {pending.kmsMax >= KMS_MAX
                ? "1,00,000+ km"
                : `${formatIndianNumber(pending.kmsMax)} km`}
            </span>
          </div>
        </Accordion>

        <Accordion title="Owner">
          {ownerOptions.map((option) => (
            <CheckOption
              key={option.value}
              label={option.label}
              count={option.count}
              checked={pending.ownerCounts.includes(option.value)}
              onChange={() =>
                setPending({
                  ...pending,
                  ownerCounts: toggle(pending.ownerCounts, option.value)
                })
              }
            />
          ))}
        </Accordion>

        <Accordion title="Colour">
          {colours.length === 0 ? (
            <p className="text-sm text-muted">No colours in stock.</p>
          ) : (
            colours.map((item) => (
              <CheckOption
                key={item.colour}
                label={item.colour}
                count={item.count}
                checked={pending.colours.includes(item.colour)}
                onChange={() =>
                  setPending({ ...pending, colours: toggle(pending.colours, item.colour) })
                }
              />
            ))
          )}
        </Accordion>
      </div>

      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            key="filter-error"
            role="alert"
            className="mt-4 rounded-xl border border-white/10 bg-surface-raised px-4 py-3 text-sm text-foreground"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <button
        type="button"
        onClick={handleApply}
        className="group/btn mt-5 min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#f1d98a_0%,#d4a93c_48%,#c49a2b_100%)] px-5 py-3 text-[0.78rem] font-semibold uppercase tracking-[0.12em] text-[#17130a] shadow-glow transition-[transform,background-color,box-shadow,filter] duration-200 ease-out hover:shadow-glow-strong hover:brightness-[1.06] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100"
      >
        Apply filters
      </button>
      <button
        type="button"
        onClick={onClear}
        className="mt-2 w-full px-5 py-2 text-[0.72rem] font-medium uppercase tracking-[0.14em] text-muted transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
      >
        Clear all
      </button>
    </div>
  );
}

interface Pill {
  key: string;
  label: string;
  clear: () => void;
}

/**
 * Result count that slides to the new total when filters change.
 * Visual only (aria-hidden); the surrounding aria-live region carries the
 * plain final text so screen readers hear one clean announcement.
 */
function AnimatedTotal({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <>{value}</>;
  return (
    <span className="relative inline-block overflow-hidden align-baseline" aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className="inline-block will-change-transform"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Collection() {
  const [params, setParams] = useSearchParams();
  const applied = useMemo(() => readFilters(params), [params]);
  const [pending, setPending] = useState<Filters>(applied);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPanelRef = useRef<HTMLDivElement>(null);
  const filterCloseRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(filtersOpen, filterPanelRef, {
    initialFocusRef: filterCloseRef,
    onEscape: () => setFiltersOpen(false)
  });
  const reduceMotion = useReducedMotion();
  const wishlist = useWishlist();
  const wishlistOnly = params.get("wishlist") === "1";
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/collection", {
    title: "Current Stock | RCB Motors",
    description: "Browse the current RCB Motors collection of pre-owned luxury automobiles."
  });

  useEffect(() => {
    setPending(applied);
  }, [applied]);

  useEffect(() => {
    if (!filtersOpen) return;
    lockPageScroll();
    document.body.style.overflow = "hidden";
    return () => {
      unlockPageScroll();
      document.body.style.overflow = "";
    };
  }, [filtersOpen]);

  const knownSorts: CarSortField[] = [
    "createdAt",
    "price",
    "yearOfManufacture",
    "kmsDriven",
    "title",
    "status",
    "featuredOrder",
    "updatedAt"
  ];
  const rawSort = params.get("sort") as CarSortField | null;
  const sort: CarSortField = rawSort && knownSorts.includes(rawSort) ? rawSort : "createdAt";
  const order = params.get("order") === "asc" ? "asc" : "desc";
  const view = params.get("view") === "list" ? "list" : "grid";
  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);

  const filtersQuery = useCarFilters();
  const modelsQuery = useCarFilters(pending.makes.length > 0 ? pending.makes : undefined);

  const query = useCars({
    q: applied.q || undefined,
    makes: applied.makes.length ? applied.makes : undefined,
    models: applied.models.length ? applied.models : undefined,
    colours: applied.colours.length ? applied.colours : undefined,
    ownerCounts: applied.ownerCounts.length ? applied.ownerCounts : undefined,
    ids: wishlistOnly ? (wishlist.ids.length > 0 ? wishlist.ids : ["__none__"]) : undefined,
    bodyTypes: applied.bodyTypes.length ? applied.bodyTypes : undefined,
    fuelTypes: applied.fuelTypes.length ? applied.fuelTypes : undefined,
    transmissions: applied.transmissions.length ? applied.transmissions : undefined,
    yearMin: applied.yearMin ? Number(applied.yearMin) : undefined,
    yearMax: applied.yearMax ? Number(applied.yearMax) : undefined,
    priceMin: applied.priceMin ? Number(applied.priceMin) : undefined,
    priceMax: applied.priceMax ? Number(applied.priceMax) : undefined,
    kmsMax: applied.kmsMax < KMS_MAX ? applied.kmsMax : undefined,
    sort,
    order,
    page,
    pageSize: PAGE_SIZE
  });

  const activeCount =
    (applied.q ? 1 : 0) +
    applied.makes.length +
    applied.models.length +
    applied.bodyTypes.length +
    applied.fuelTypes.length +
    applied.transmissions.length +
    applied.colours.length +
    applied.ownerCounts.length +
    (applied.yearMin ? 1 : 0) +
    (applied.yearMax ? 1 : 0) +
    (applied.priceMin ? 1 : 0) +
    (applied.priceMax ? 1 : 0) +
    (applied.kmsMax < KMS_MAX ? 1 : 0) +
    (wishlistOnly ? 1 : 0);

  const commit = (next: Filters, nextPage = 1, keepWishlist = wishlistOnly) => {
    const nextParams = new URLSearchParams();
    if (next.q) nextParams.set("q", next.q);
    if (next.makes.length) nextParams.set("makes", next.makes.join(","));
    if (next.models.length) nextParams.set("models", next.models.join(","));
    if (next.bodyTypes.length) nextParams.set("bodyTypes", next.bodyTypes.join(","));
    if (next.fuelTypes.length) nextParams.set("fuelTypes", next.fuelTypes.join(","));
    if (next.transmissions.length) nextParams.set("transmissions", next.transmissions.join(","));
    if (next.colours.length) nextParams.set("colours", next.colours.join(","));
    if (next.ownerCounts.length) nextParams.set("ownerCounts", next.ownerCounts.join(","));
    if (next.yearMin) nextParams.set("yearMin", next.yearMin);
    if (next.yearMax) nextParams.set("yearMax", next.yearMax);
    if (next.priceMin) nextParams.set("priceMin", next.priceMin);
    if (next.priceMax) nextParams.set("priceMax", next.priceMax);
    if (next.kmsMax < KMS_MAX) nextParams.set("kmsMax", String(next.kmsMax));
    if (keepWishlist) nextParams.set("wishlist", "1");
    if (sort !== "createdAt") nextParams.set("sort", sort);
    if (order !== "desc") nextParams.set("order", order);
    if (view === "list") nextParams.set("view", "list");
    if (nextPage > 1) nextParams.set("page", String(nextPage));
    setParams(nextParams);
  };

  const updateView = (nextView: "grid" | "list") => {
    const next = new URLSearchParams(params);
    if (nextView === "list") next.set("view", "list");
    else next.delete("view");
    next.delete("page");
    setParams(next);
  };

  const updateSort = (value: string) => {
    const next = new URLSearchParams(params);
    const [field, direction] = value.split(":");
    if (!field || !direction) return;
    next.delete("sort");
    next.delete("order");
    if (field !== "createdAt" || direction !== "desc") {
      next.set("sort", field);
      next.set("order", direction);
    }
    next.delete("page");
    setParams(next);
  };

  const clearAll = () => {
    setPending(EMPTY_FILTERS);
    const next = new URLSearchParams();
    if (view === "list") next.set("view", "list");
    if (sort !== "createdAt") next.set("sort", sort);
    if (order !== "desc") next.set("order", order);
    setParams(next);
  };

  const removeWishlist = () => {
    const next = new URLSearchParams(params);
    next.delete("wishlist");
    next.delete("page");
    setParams(next);
  };

  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  const facet = filtersQuery.data;
  const makes = facet?.makes ?? [];
  const models = pending.makes.length > 0 ? (modelsQuery.data?.models ?? facet?.models ?? []) : (facet?.models ?? []);
  const bodyCounts = new Map((facet?.bodyTypes ?? []).map((item) => [item.bodyType, item.count]));
  const fuelCounts = new Map((facet?.fuelTypes ?? []).map((item) => [item.fuelType, item.count]));
  const transmissionCounts = new Map(
    (facet?.transmissions ?? []).map((item) => [item.transmission, item.count])
  );
  const ownerCountMap = new Map((facet?.ownerCounts ?? []).map((item) => [item.ownerCount, item.count]));
  const ownerOptions = [
    { value: 1, label: formatOwnerCount(1), count: ownerCountMap.get(1) ?? 0 },
    { value: 2, label: formatOwnerCount(2), count: ownerCountMap.get(2) ?? 0 },
    {
      value: 3,
      label: formatOwnerCount(3),
      count: [...ownerCountMap.entries()]
        .filter(([value]) => value >= 3)
        .reduce((sum, [, count]) => sum + count, 0)
    }
  ];

  const pills: Pill[] = [];
  if (wishlistOnly)
    pills.push({ key: "wishlist", label: "Wishlist only", clear: removeWishlist });
  if (applied.q)
    pills.push({ key: "q", label: `“${applied.q}”`, clear: () => commit({ ...applied, q: "" }) });
  applied.makes.forEach((make) =>
    pills.push({
      key: `make-${make}`,
      label: make,
      clear: () =>
        commit({ ...applied, makes: applied.makes.filter((m) => m !== make), models: [] })
    })
  );
  applied.models.forEach((model) =>
    pills.push({
      key: `model-${model}`,
      label: model,
      clear: () => commit({ ...applied, models: applied.models.filter((m) => m !== model) })
    })
  );
  applied.bodyTypes.forEach((value) =>
    pills.push({
      key: `body-${value}`,
      label: BODY_TYPE_LABELS[value],
      clear: () => commit({ ...applied, bodyTypes: applied.bodyTypes.filter((v) => v !== value) })
    })
  );
  applied.fuelTypes.forEach((value) =>
    pills.push({
      key: `fuel-${value}`,
      label: FUEL_TYPE_LABELS[value],
      clear: () => commit({ ...applied, fuelTypes: applied.fuelTypes.filter((v) => v !== value) })
    })
  );
  applied.transmissions.forEach((value) =>
    pills.push({
      key: `trans-${value}`,
      label: TRANSMISSION_LABELS[value],
      clear: () =>
        commit({ ...applied, transmissions: applied.transmissions.filter((v) => v !== value) })
    })
  );
  applied.colours.forEach((colour) =>
    pills.push({
      key: `colour-${colour}`,
      label: colour,
      clear: () => commit({ ...applied, colours: applied.colours.filter((c) => c !== colour) })
    })
  );
  applied.ownerCounts.forEach((value) =>
    pills.push({
      key: `owner-${value}`,
      label: formatOwnerCount(value),
      clear: () =>
        commit({ ...applied, ownerCounts: applied.ownerCounts.filter((v) => v !== value) })
    })
  );
  if (applied.yearMin || applied.yearMax)
    pills.push({
      key: "year",
      label: `${applied.yearMin || "…"}`.trim() === "…" && !applied.yearMax
        ? `Year …–${applied.yearMax}`
        : applied.yearMin && applied.yearMax
          ? `${applied.yearMin}–${applied.yearMax}`
          : applied.yearMin
            ? `${applied.yearMin} onwards`
            : `Up to ${applied.yearMax}`,
      clear: () => commit({ ...applied, yearMin: "", yearMax: "" })
    });
  if (applied.priceMin || applied.priceMax)
    pills.push({
      key: "price",
      label: `${applied.priceMin ? formatRupees(Number(applied.priceMin)) : "Any"} – ${applied.priceMax ? formatRupees(Number(applied.priceMax)) : "Any"}`,
      clear: () => commit({ ...applied, priceMin: "", priceMax: "" })
    });
  if (applied.kmsMax < KMS_MAX)
    pills.push({
      key: "kms",
      label: `Up to ${formatIndianNumber(applied.kmsMax)} km`,
      clear: () => commit({ ...applied, kmsMax: KMS_MAX })
    });

  const panelProps = {
    pending,
    setPending,
    makes,
    models,
    bodyCounts,
    fuelCounts,
    transmissionCounts,
    colours: facet?.colours ?? [],
    ownerOptions
  };

  return (
    <div>
      <section className="relative overflow-hidden border-b border-white/10 bg-surface/30">
        <GoldRibbon className="absolute -right-16 top-1/2 h-48 w-[34rem] -translate-y-1/2 opacity-35" />
        <div className="container-shell relative py-16 sm:py-24 lg:py-28">
          <p className="eyebrow eyebrow-flanked">Our collection</p>
          <h1 className="mt-4 text-[clamp(2.5rem,6vw,5rem)] font-medium leading-[0.95] tracking-tight">
            {wishlistOnly ? "Your wishlist" : "Current Stock"}
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted">
            {wishlistOnly
              ? "The cars you have saved on this device."
              : "A curated selection of pre-owned luxury automobiles"}
          </p>
        </div>
      </section>

      <div className="container-shell grid gap-10 py-12 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div
            data-nested-scroll
            className="luxury-inset sticky top-[6rem] max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-gold/20 bg-surface p-6"
          >
            <FilterPanel
              {...panelProps}
              onApply={(filters) => commit(filters ?? pending)}
              onClear={clearAll}
            />
          </div>
        </aside>

        <div>
          {/* Keeps heading order h1 → h2 → card h3s on mobile, where the
              desktop sidebar (with its own "Filter by" h2) is hidden. */}
          <h2 className="sr-only">Vehicles in the collection</h2>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
                aria-controls="collection-filters-panel"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold/25 px-4 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {activeCount > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.65rem] font-semibold text-[#17130a]">
                    {activeCount}
                  </span>
                ) : null}
              </button>
              <p className="text-sm tabular-nums text-muted" aria-live="polite">
                <span className="sr-only">
                  {total} {total === 1 ? "Vehicle" : "Vehicles"} in Stock
                </span>
                <span aria-hidden="true">
                  <span className="font-medium text-foreground">
                    <AnimatedTotal value={total} />
                  </span>{" "}
                  {total === 1 ? "Vehicle" : "Vehicles"} in Stock
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted">
                <span className="hidden sm:inline">Sort By:</span>
                <select
                  value={`${sort}:${order}`}
                  onChange={(event) => updateSort(event.target.value)}
                  aria-label="Sort vehicles"
                  className="h-11 cursor-pointer rounded-full border border-white/10 bg-surface-raised pl-4 pr-11 text-xs font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
                >
                  <option value="createdAt:desc">Newest First</option>
                  <option value="price:asc">Price: Low to High</option>
                  <option value="price:desc">Price: High to Low</option>
                  <option value="yearOfManufacture:desc">Year: Newest First</option>
                  <option value="kmsDriven:asc">Kilometres: Low to High</option>
                </select>
              </label>
              <div className="flex items-center gap-1 rounded-full border border-white/10 p-1">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={view === "grid"}
                  onClick={() => updateView("grid")}
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full transition-[transform,background-color,color] duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100",
                    view === "grid" ? "bg-gold text-[#17130a]" : "text-muted hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={view === "list"}
                  onClick={() => updateView("list")}
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full transition-[transform,background-color,color] duration-200 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100",
                    view === "list" ? "bg-gold text-[#17130a]" : "text-muted hover:text-foreground"
                  )}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {pills.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
              <AnimatePresence initial={false}>
                {pills.map((pill) => (
                  <motion.span
                    key={pill.key}
                    layout={!reduceMotion}
                    className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold/10 py-1 pl-3 pr-1 text-xs text-foreground"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2, ease: EASE_OUT }}
                  >
                    {pill.label}
                    <button
                      type="button"
                      onClick={pill.clear}
                      aria-label={`Remove filter ${pill.label}`}
                      className="grid h-5 w-5 place-items-center rounded-full text-gold transition-[transform,background-color] duration-200 hover:bg-gold/20 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100"
                    >
                      <X aria-hidden="true" className="h-3 w-3" />
                    </button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <button
                type="button"
                onClick={clearAll}
                className="text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                Clear all
              </button>
            </div>
          ) : null}

          {query.isPending ? (
            <div
              className={cn("mt-6 grid gap-6", view === "grid" ? "sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1")}
              aria-label="Loading vehicles"
              aria-busy="true"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <CarCardSkeleton key={index} variant={view} />
              ))}
            </div>
          ) : query.isError ? (
            <div className="animate-fade-in mt-10 rounded-2xl border border-white/10 bg-surface p-8 motion-reduce:animate-none" role="alert">
              <p className="font-serif text-2xl">The collection could not be loaded.</p>
              <p className="mt-2 text-sm text-muted">
                The request failed. Try again in a moment.
              </p>
              <Button variant="secondary" className="mt-5" onClick={() => void query.refetch()}>
                Try again
              </Button>
            </div>
          ) : total === 0 ? (
            <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
              <p className="font-serif text-2xl">
                {wishlistOnly && wishlist.ids.length === 0
                  ? "Your wishlist is empty."
                  : "No vehicles match those filters."}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                {wishlistOnly && wishlist.ids.length === 0
                  ? "Tap the heart on any car and it will be saved here on this device."
                  : "Try widening the price or mileage range, or clear the filters to see the full collection."}
              </p>
              <Button variant="secondary" className="mt-5" onClick={clearAll}>
                <RotateCcw className="h-4 w-4" />
                CLEAR ALL
              </Button>
            </div>
          ) : (
            <>
              <motion.div
                layout={!reduceMotion}
                className={cn(
                  "mt-6 grid gap-6",
                  view === "grid" ? "sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1"
                )}
              >
                {reduceMotion ? (
                  query.data.items.map((car, index) => (
                    <CarCard key={car.id} car={car} variant={view} eager={index < 3} />
                  ))
                ) : (
                  <AnimatePresence mode="popLayout" initial={false}>
                    {query.data.items.map((car, index) => (
                      <motion.div
                        key={`${view}-${car.id}`}
                        layout
                        className="h-full"
                        initial={{ opacity: 0, scale: 0.97, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.28, ease: EASE_OUT }}
                      >
                        <CarCard car={car} variant={view} eager={index < 3} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </motion.div>

              {totalPages > 1 ? (
                <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-3">
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => commit(applied, page - 1)}
                  >
                    Previous
                  </Button>
                  <p className="text-sm tabular-nums text-muted">
                    Page {page} of {totalPages}
                  </p>
                  <Button
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => commit(applied, page + 1)}
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {filtersOpen ? (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            <motion.button
              type="button"
              aria-label="Close filters"
              onClick={() => setFiltersOpen(false)}
              className="absolute inset-0 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              ref={filterPanelRef}
              id="collection-filters-panel"
              data-nested-scroll
              className="absolute inset-y-0 left-0 w-[min(22rem,92vw)] overflow-y-auto border-r border-gold/25 bg-surface p-5 shadow-glow"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-serif text-lg">Filters</span>
              <button
                ref={filterCloseRef}
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <FilterPanel
              {...panelProps}
              onApply={(filters) => {
                commit(filters ?? pending);
                setFiltersOpen(false);
              }}
              onClear={() => {
                clearAll();
                setFiltersOpen(false);
              }}
            />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
