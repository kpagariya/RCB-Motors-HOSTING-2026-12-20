import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  IndianRupee,
  MapPin,
  Plus,
  Search,
  ShieldCheck
} from "lucide-react";
import {
  AnimatePresence,
  animate as fmAnimate,
  motion,
  useMotionValue,
  useReducedMotion
} from "framer-motion";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BODY_TYPE_LABELS,
  FUEL_TYPE_LABELS,
  INSPECTION_ITEMS,
  type BodyType,
  type PublicHome
} from "@rcbmotors/shared";
import { CountUp } from "../components/motion/CountUp";
import { EASE_OUT } from "../components/motion/motion";
import { CarCard } from "../components/public/CarCard";
import { GoldRibbon } from "../components/public/GoldRibbon";
import { GoogleReviews } from "../components/public/GoogleReviews";
import { JsonLd } from "../components/seo/JsonLd";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { buttonVariants } from "../components/ui/button-variants";
import { CarCardSkeleton, Skeleton } from "../components/ui/Skeleton";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { useFounders, useHome, usePageSeo } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { organizationJsonLd } from "../lib/seo";
import {
  formatKms,
  formatPriceCompact,
  formatRupees,
  priceCeilingFromEmi
} from "../lib/format";
import { site, whatsappHref } from "../lib/site";
import { cn } from "../lib/utils";

const BUDGET_BANDS = [
  { label: "Any budget", value: "" },
  { label: "Under ₹10 Lakh", value: ":1000000" },
  { label: "₹10–25 Lakh", value: "1000000:2500000" },
  { label: "₹25–50 Lakh", value: "2500000:5000000" },
  { label: "₹50 Lakh–1 Cr", value: "5000000:10000000" },
  { label: "₹1 Cr +", value: "10000000:" }
] as const;

/** Gold initials monogram for testimonial avatars. */
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

/** A car's cover photo (isCover first, else its first image), or null. */
function coverImage(car: PublicHome["featured"][number]) {
  return car.images.find((image) => image.isCover) ?? car.images[0] ?? null;
}

function SectionHeading({
  eyebrow,
  title,
  actionLabel,
  actionTo
}: {
  eyebrow: string;
  title: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow eyebrow-flanked">{eyebrow}</p>
        <h2 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{title}</h2>
        <div aria-hidden="true" className="mt-4 h-px w-24 bg-gold/70" />
      </div>
      {actionLabel && actionTo ? (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-gold hover:underline"
        >
          {actionLabel}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

function HeroSearchPanel({ home }: { home: PublicHome }) {
  const navigate = useNavigate();
  const [make, setMake] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [budget, setBudget] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (make) params.set("makes", make);
    if (bodyType) params.set("bodyTypes", bodyType);
    if (budget) {
      const [min, max] = budget.split(":");
      if (min) params.set("priceMin", min);
      if (max) params.set("priceMax", max);
    }
    const qs = params.toString();
    navigate(qs ? `/collection?${qs}` : "/collection");
  };

  const selectClass =
    "w-full cursor-pointer rounded-full border border-white/15 bg-surface-raised/80 py-2.5 pl-4 pr-11 text-sm font-medium text-foreground shadow-sm outline-none backdrop-blur transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25";

  return (
    <form
      onSubmit={submit}
      className="glass-panel mt-10 rounded-2xl p-5 sm:p-6"
      aria-label="Find your car"
    >
      <p className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-gold">
        <Search aria-hidden="true" className="h-4 w-4" />
        Find your car
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-muted">
          Brand
          <select value={make} onChange={(e) => setMake(e.target.value)} className={cn(selectClass, "mt-1.5")}>
            <option value="">All brands</option>
            {home.brands.map((brand) => (
              <option key={brand.make} value={brand.make}>
                {brand.make} ({brand.count})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Category
          <select value={bodyType} onChange={(e) => setBodyType(e.target.value)} className={cn(selectClass, "mt-1.5")}>
            <option value="">All categories</option>
            {home.categories.map((category) => (
              <option key={category.bodyType} value={category.bodyType}>
                {BODY_TYPE_LABELS[category.bodyType as BodyType]} ({category.count})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Budget
          <select value={budget} onChange={(e) => setBudget(e.target.value)} className={cn(selectClass, "mt-1.5")}>
            {BUDGET_BANDS.map((band) => (
              <option key={band.label} value={band.value}>
                {band.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" className="sm:w-auto">
          Search the collection
          <ArrowRight className="h-4 w-4" />
        </Button>
        <p className="text-xs text-muted">
          Every result is a real car in stock today — counts update with the showroom floor.
        </p>
      </div>
    </form>
  );
}

function BrandMarquee({ home }: { home: PublicHome }) {
  if (home.brands.length === 0) return null;
  const row = (hidden: boolean) => (
    <div aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {home.brands.map((brand) => (
        <span key={brand.make} className="flex items-center">
          <Link
            to={`/collection?makes=${encodeURIComponent(brand.make)}`}
            tabIndex={hidden ? -1 : undefined}
            className="whitespace-nowrap px-6 font-serif text-xl text-foreground/60 transition-colors hover:text-gold"
          >
            {brand.make}
            <span className="ml-2 align-middle text-xs tabular-nums text-muted">{brand.count}</span>
          </Link>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-gold/50" />
        </span>
      ))}
    </div>
  );
  return (
    <section aria-label="Brands in stock" className="group/marquee overflow-hidden border-b border-white/10 bg-surface/30 py-5">
      <div className="animate-marquee flex w-max group-hover/marquee:[animation-play-state:paused] group-focus-within/marquee:[animation-play-state:paused] motion-reduce:animate-none">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

function FeaturedCarousel({ home }: { home: PublicHome }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const limitsRef = useRef({ left: 0, right: 0 });
  const suppressClickRef = useRef(false);
  const [limits, setLimits] = useState({ left: 0, right: 0 });
  const x = useMotionValue(0);
  const reduceMotion = useReducedMotion();

  // Measure how far the track can travel; recompute on resize. The track
  // moves with transform only, so dragging never triggers layout.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => {
      const trackWidth = trackRef.current?.scrollWidth ?? viewport.clientWidth;
      const next = { left: Math.min(0, viewport.clientWidth - trackWidth), right: 0 };
      limitsRef.current = next;
      setLimits(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    if (trackRef.current) observer.observe(trackRef.current);
    return () => observer.disconnect();
  }, [home.featured.length]);

  // Drive the progress bar straight from the MotionValue (no re-renders).
  useEffect(
    () =>
      x.on("change", (value) => {
        const min = limitsRef.current.left;
        const progress = min < 0 ? Math.max(0, Math.min(1, value / min)) : 0;
        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${progress})`;
        }
      }),
    [x]
  );

  const moveBy = (direction: 1 | -1) => {
    const target = Math.max(
      limitsRef.current.left,
      Math.min(0, x.get() + direction * -400)
    );
    if (reduceMotion) x.set(target);
    else fmAnimate(x, target, { duration: 0.45, ease: EASE_OUT });
  };

  const jumpTo = (target: number) => {
    const clamped = Math.max(limitsRef.current.left, Math.min(0, target));
    if (reduceMotion) x.set(clamped);
    else fmAnimate(x, clamped, { duration: 0.45, ease: EASE_OUT });
  };

  return (
    <section className="container-shell py-20 sm:py-24 lg:py-32">
      <SectionHeading eyebrow="Featured" title="Featured cars" actionLabel="All vehicles" actionTo="/collection" />
      {home.featured.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-8 text-center">
          <p className="font-serif text-2xl">No featured cars are listed at the moment.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Browse the full collection, or tell us what you are looking for.
          </p>
          <Link to="/bespoke-sourcing" className="mt-4 inline-block text-sm text-gold hover:underline">
            Send a sourcing brief
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Drag to explore</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveBy(-1)}
                aria-label="Scroll featured cars back"
                className="grid h-11 w-11 place-items-center rounded-full border border-gold/25 text-foreground/80 transition-[transform,border-color,color] duration-200 hover:border-gold/50 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => moveBy(1)}
                aria-label="Scroll featured cars forward"
                className="grid h-11 w-11 place-items-center rounded-full border border-gold/25 text-foreground/80 transition-[transform,border-color,color] duration-200 hover:border-gold/50 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div
            ref={viewportRef}
            className="mt-4 cursor-grab overflow-hidden pb-4 outline-none focus-visible:ring-2 focus-visible:ring-gold/70 active:cursor-grabbing"
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured cars carousel. Drag, or use the arrow keys, to browse."
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                moveBy(1);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                moveBy(-1);
              } else if (event.key === "Home") {
                event.preventDefault();
                jumpTo(0);
              } else if (event.key === "End") {
                event.preventDefault();
                jumpTo(limitsRef.current.left);
              }
            }}
            onClickCapture={(event) => {
              if (suppressClickRef.current) {
                event.preventDefault();
                event.stopPropagation();
                suppressClickRef.current = false;
              }
            }}
          >
            <motion.div
              ref={trackRef}
              className="flex w-max touch-pan-y gap-6 select-none"
              style={{ x }}
              drag="x"
              dragConstraints={limits}
              dragElastic={0.06}
              onDragEnd={(_event, info) => {
                if (Math.abs(info.offset.x) > 8) suppressClickRef.current = true;
              }}
            >
              {home.featured.map((car, index) => (
                <div key={car.id} className="w-[85vw] max-w-[380px] shrink-0 sm:w-[380px]">
                  <CarCard car={car} eager={index < 2} />
                </div>
              ))}
            </motion.div>
          </div>
          <div aria-hidden="true" className="h-0.5 overflow-hidden rounded-full bg-white/10">
            <div ref={progressRef} className="h-full origin-left scale-x-0 bg-gold" />
          </div>
        </>
      )}
    </section>
  );
}

function EmiTeaser() {
  const [emi, setEmi] = useState(45000);
  const [downPayment, setDownPayment] = useState(500000);
  const [tenureYears, setTenureYears] = useState(5);
  const [rate, setRate] = useState(9.5);

  const ceiling = priceCeilingFromEmi({
    monthlyEmi: emi,
    downPayment,
    annualRatePercent: rate,
    tenureMonths: tenureYears * 12
  });

  const inputClass =
    "mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-surface-raised px-3 text-sm tabular-nums text-foreground outline-none transition-[border-color,box-shadow] duration-200 focus:border-gold/60 focus:ring-2 focus:ring-gold/25";

  return (
    <section id="finance" className="border-y border-white/10 bg-surface/30">
      <div className="container-shell py-20 sm:py-24 lg:py-32">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">Finance</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
              What could your budget carry?
            </h2>
            <div aria-hidden="true" className="mt-4 h-px w-24 bg-gold/70" />
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">
              Enter a monthly figure that feels right, add your down payment, and we will show
              the car price it corresponds to. Indicative only — any finance is subject to the
              lender&rsquo;s approval and the finally agreed terms.
            </p>
            <Link to="/finance" className="mt-4 inline-block text-sm text-gold hover:underline">
              Open the full finance calculator
            </Link>
          </div>
          <div className="luxury-inset rounded-2xl border border-gold/20 bg-surface p-6 shadow-lift sm:p-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs text-muted">
                Monthly EMI (₹)
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={emi || ""}
                  onChange={(e) => setEmi(Number(e.target.value))}
                  className={inputClass}
                />
              </label>
              <label className="text-xs text-muted">
                Down payment (₹)
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={downPayment || ""}
                  onChange={(e) => setDownPayment(Number(e.target.value))}
                  className={inputClass}
                />
              </label>
              <label className="text-xs text-muted">
                Tenure
                <select
                  value={tenureYears}
                  onChange={(e) => setTenureYears(Number(e.target.value))}
                  className={cn(inputClass, "cursor-pointer pr-11 font-medium hover:border-gold/50")}
                >
                  <option value={3}>3 years</option>
                  <option value={5}>5 years</option>
                  <option value={7}>7 years</option>
                </select>
              </label>
              <label className="text-xs text-muted">
                Interest rate (% p.a.)
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  inputMode="decimal"
                  value={rate || ""}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-white/10 pt-5">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-muted">Indicative price ceiling</p>
                <p className="gold-text-gradient mt-1 font-serif text-4xl tabular-nums">
                  {ceiling > 0 ? formatPriceCompact(ceiling) : "—"}
                </p>
                <p className="text-sm tabular-nums text-muted">
                  {ceiling > 0 ? formatRupees(ceiling) : "Enter an EMI to calculate"}
                </p>
              </div>
              {ceiling > 0 ? (
                <Link
                  to={`/collection?priceMax=${ceiling}`}
                  className={buttonVariants({ variant: "primary" })}
                >
                  Browse cars in this budget
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const heroContainerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } }
};

const heroItemVariants = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: EASE_OUT } }
};

const heroWordVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } }
};

const HEADLINE_WORDS: Array<{ text: string; gold?: boolean }> = [
  { text: "A" },
  { text: "considered" },
  { text: "way" },
  { text: "to" },
  { text: "buy" },
  { text: "a" },
  { text: "rare", gold: true },
  { text: "car.", gold: true }
];

/**
 * Home hero: a full-bleed showroom photograph anchored right on desktop,
 * stacked above the copy on mobile, with staggered word reveal, a rotating
 * featured-car glass bar and count-up measured stats. All motion is
 * transform/opacity and collapses under prefers-reduced-motion.
 */
function HeroSection({ data }: { data: PublicHome }) {
  const reduceMotion = useReducedMotion();
  // The admin-managed HOME_HERO banner is the hero photograph when one is
  // active; the bundled showroom photo is the fallback.
  const heroBanner = data.banners.find((banner) => banner.placement === "HOME_HERO");
  const heroSrc = heroBanner?.imageUrl ?? "/img/hero.webp";
  // The banner area shows real stock cars — every featured car with its own
  // cover photo and name. The admin banner image remains only as a fallback
  // when no car photo is available.
  const showcaseCars = (data.featured.length > 0 ? data.featured : data.latest).filter(
    (car) => coverImage(car) !== null
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [showcasePaused, setShowcasePaused] = useState(false);
  const activeCar = showcaseCars[Math.min(activeIndex, showcaseCars.length - 1)] ?? null;
  const activeCover = activeCar ? coverImage(activeCar) : null;
  const goToSlide = (index: number) => {
    if (showcaseCars.length === 0) return;
    setActiveIndex(((index % showcaseCars.length) + showcaseCars.length) % showcaseCars.length);
  };

  // Gentle auto-advance, paused on hover/focus and for reduced-motion users
  // (who still get the arrows and dots).
  useEffect(() => {
    if (reduceMotion || showcasePaused || showcaseCars.length <= 1) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setActiveIndex((index) => (index + 1) % showcaseCars.length);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reduceMotion, showcasePaused, showcaseCars.length]);

  const measuredStats = [
    { value: data.stats.totalVehicles, label: "Vehicles in stock" },
    { value: data.stats.available, label: "Available now" },
    { value: data.stats.brands, label: "Brands represented" },
    { value: data.stats.showrooms, label: "Showrooms" }
  ].filter((stat) => stat.value > 0);

  const grainStyle = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E\")",
    backgroundSize: "120px 120px"
  } as const;

  const featuredCard = activeCar && activeCover ? (
    <div
      className="group w-full rounded-2xl border border-[#D4A93C]/35 bg-[rgba(14,14,17,0.55)] p-4 shadow-lift backdrop-blur-[14px] outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured cars. Use the arrow keys or buttons to browse."
      onMouseEnter={() => setShowcasePaused(true)}
      onMouseLeave={() => setShowcasePaused(false)}
      onFocus={() => setShowcasePaused(true)}
      onBlur={() => setShowcasePaused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          goToSlide(activeIndex + 1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          goToSlide(activeIndex - 1);
        }
      }}
    >
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={activeCar.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.35, ease: EASE_OUT }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-gold">
                Featured in the collection
              </p>
              <Link
                to={`/collection/${activeCar.slug}`}
                className="mt-1 block truncate font-serif text-lg leading-snug text-[#F3F0E9] transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                {activeCar.title}
              </Link>
              <p className="mt-0.5 text-[0.7rem] tabular-nums text-[#A6A196]">
                {activeCar.yearOfManufacture} |{" "}
                {formatKms(activeCar.kmsDriven).replace(/ km$/, " kms")} |{" "}
                {FUEL_TYPE_LABELS[activeCar.fuelType]}
              </p>
            </div>
            <p className="mt-1 flex shrink-0 items-center gap-1.5 font-serif text-base tabular-nums text-[#F1D98A]">
              {formatRupees(activeCar.price)}
              <ArrowUpRight
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {showcaseCars.length > 1 ? (
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            {showcaseCars.map((car, index) => (
              <button
                key={car.id}
                type="button"
                aria-label={`Show ${car.title}`}
                aria-current={index === activeIndex ? true : undefined}
                onClick={() => goToSlide(index)}
                className="group/dot grid h-6 w-6 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
                    index === activeIndex
                      ? "w-5 bg-gold"
                      : "w-2 bg-white/40 group-hover/dot:bg-white/70"
                  )}
                />
              </button>
            ))}
          </span>
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous featured car"
              onClick={() => goToSlide(activeIndex - 1)}
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/5 text-white backdrop-blur transition-[transform,border-color,color] duration-200 hover:border-gold/60 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next featured car"
              onClick={() => goToSlide(activeIndex + 1)}
              className="grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/5 text-white backdrop-blur transition-[transform,border-color,color] duration-200 hover:border-gold/60 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </span>
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <section className="relative overflow-hidden bg-[#0A0A0B] md:-mt-[88px] md:min-h-[88svh] lg:min-h-[min(100svh,920px)]">
      {/* Mobile: the photograph sits on top, text below it on solid brand black. */}
      <div className="relative md:hidden">
        <motion.img
          src={heroSrc}
          width={1920}
          height={1080}
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="block h-auto w-full [mask-image:linear-gradient(to_bottom,#000_62%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,#000_62%,transparent_100%)] [filter:brightness(1.03)_contrast(1.07)_saturate(1.06)]"
          initial={{ scale: reduceMotion ? 1 : 1.04 }}
          animate={{ scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 14, ease: "easeOut" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#0A0A0B_0%,rgba(10,10,11,.55)_28%,transparent_52%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.015]"
          style={grainStyle}
        />
      </div>

      {/* Tablet/desktop: the photograph covers the whole hero at natural
          scale (no heavy zoom or brightening filter, so the car stays sharp
          and fully framed), anchored right. A moderate brand-black scrim
          sits behind the copy on the left — light enough that the showroom
          facade, pillars and their warm uplights stay visible instead of a
          blank black band — and fades out well before the car, which stays
          clear on the right. Headline legibility comes from the bold type
          + dark text-shadow + the radial behind the headline block. */}
      <motion.img
        src={heroSrc}
        width={1920}
        height={1080}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="pointer-events-none absolute inset-0 hidden h-full w-full select-none object-cover object-[72%_center] will-change-transform md:block [filter:brightness(1.04)_contrast(1.07)_saturate(1.06)]"
        initial={{ scale: reduceMotion ? 1 : 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 14, ease: "easeOut" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,11,.72)_0%,rgba(10,10,11,.60)_22%,rgba(10,10,11,.40)_36%,rgba(10,10,11,.18)_48%,transparent_60%)]" />
        {/* Extra depth directly behind the headline block, fading out before
            it reaches the car on the right. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_44%_38%_at_24%_32%,rgba(10,10,11,0.50),transparent_70%)]" />
        {/* Warm showroom glow low on the left, so the pillars/facade keep
            their golden uplight instead of reading as flat black. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_36%_32%_at_12%_68%,rgba(212,169,60,0.13),transparent_70%)]" />
        <div className="absolute inset-x-0 top-0 h-[120px] bg-[linear-gradient(to_bottom,rgba(10,10,11,.55),transparent)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,#0A0A0B_0%,rgba(10,10,11,.5)_6%,transparent_17%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_48%,transparent_62%,rgba(0,0,0,.08)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgb(var(--gold)/.5),transparent)]" />
        <div className="absolute inset-0 opacity-[0.008]" style={grainStyle} />
      </div>

      <motion.div
        className="container-shell relative z-10 py-10 sm:py-14 md:pb-48 md:pt-[120px] lg:pb-48 xl:pb-6 xl:pt-[96px]"
        initial="hidden"
        animate="show"
        variants={heroContainerVariants}
      >
        <div className="max-w-[660px]">
          <motion.p
            variants={heroItemVariants}
            className="eyebrow eyebrow-flanked tracking-[0.24em] text-[#E3C26A] [text-shadow:0_1px_10px_rgba(10,10,11,0.9)]"
          >
            RCB Motors · Curated luxury automobiles
          </motion.p>
          <motion.h1
            aria-label="A considered way to buy a rare car."
            className="mt-5 max-w-4xl font-serif text-[clamp(2.9rem,6vw,5.6rem)] font-bold leading-[0.94] tracking-tight text-[#F3F0E9] [text-shadow:0_2px_18px_rgba(10,10,11,0.85),0_1px_4px_rgba(10,10,11,0.9)]"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055 } } }}
          >
            {HEADLINE_WORDS.map((word, index) => (
              <span key={`${word.text}-${index}`}>
                <motion.span
                  aria-hidden="true"
                  variants={heroWordVariants}
                  className={cn(
                    "inline-block will-change-transform",
                    // Solid theme gold (#D4A93C), bold and upright — the pale
                    // italic gradient washed out over the bright facade.
                    // Arbitrary value (not text-gold) so it stays this gold
                    // in light mode too, since the hero photo is always dark.
                    word.gold && "font-bold text-[#D4A93C]"
                  )}
                >
                  {word.text}
                </motion.span>
                {index < HEADLINE_WORDS.length - 1 ? " " : null}
              </span>
            ))}
          </motion.h1>
          <motion.p
            variants={heroItemVariants}
            className="mt-6 max-w-[520px] text-base font-medium leading-relaxed text-[#F3F0E9]/90 [text-shadow:0_1px_14px_rgba(10,10,11,0.9),0_1px_4px_rgba(10,10,11,0.95)]"
          >
            A small, deliberate collection of pre-owned luxury automobiles. Inspected,
            documented and prepared before they reach the floor.
          </motion.p>
          <motion.div variants={heroItemVariants} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/collection">
              <Button className="w-full sm:w-auto">
                View the collection
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/sell-your-car">
              <Button
                variant="outline"
                className="w-full border-[#D4A93C] text-[#F1D98A] hover:border-[#D4A93C] hover:bg-[#D4A93C]/10 sm:w-auto"
              >
                Sell your car
              </Button>
            </Link>
          </motion.div>
        </div>

        <motion.div variants={heroItemVariants} className="mt-7 max-w-[600px]">
          <HeroSearchPanel home={data} />
        </motion.div>

        {measuredStats.length > 0 ? (
          <motion.dl
            variants={heroItemVariants}
            className="mt-5 grid max-w-[600px] grid-cols-2 gap-6 [filter:drop-shadow(0_1px_8px_rgba(10,10,11,0.8))] sm:grid-cols-4"
          >
            {measuredStats.map((stat) => (
              <div key={stat.label}>
                <dt className="order-2 mt-1 block text-[0.65rem] uppercase tracking-[0.16em] text-[#A6A196]">
                  {stat.label}
                </dt>
                <dd className="gold-text-gradient font-serif text-3xl tabular-nums">
                  <CountUp value={stat.value} />
                </dd>
              </div>
            ))}
          </motion.dl>
        ) : null}

        {featuredCard ? (
          <motion.div variants={heroItemVariants} className="mt-8 md:hidden">
            {featuredCard}
          </motion.div>
        ) : null}
      </motion.div>

      {featuredCard ? (
        <div className="absolute bottom-8 right-24 z-20 hidden w-[min(520px,calc(100%-3rem))] md:block">
          {featuredCard}
        </div>
      ) : null}
    </section>
  );
}


export function Home() {
  const home = useHome();
  const founders = useFounders();
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/", {
    title: "RCB Motors — Curated Luxury Automobiles",
    description:
      "A curated collection of inspected pre-owned luxury automobiles, presented with full history and transparent pricing."
  });

  if (home.isPending) {
    return (
      <div>
        <section className="border-b border-white/10 bg-[#0A0A0B]">
          <div className="container-shell py-24 sm:py-32">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="mt-6 h-20 w-3/4 max-w-2xl" />
            <Skeleton className="mt-6 h-5 w-1/2 max-w-md" />
            <Skeleton className="mt-10 h-40 w-full max-w-xl rounded-2xl" />
          </div>
        </section>
        <section className="container-shell py-16">
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading featured cars">
            {Array.from({ length: 3 }).map((_, i) => (
              <CarCardSkeleton key={i} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (home.isError || !home.data) {
    return (
      <section className="container-shell py-24">
        <div className="animate-fade-in rounded-2xl border border-white/10 bg-surface p-8 motion-reduce:animate-none" role="alert">
          <p className="font-serif text-2xl">The showroom could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">The request failed. Try again in a moment.</p>
          <Button variant="secondary" className="mt-5" onClick={() => void home.refetch()}>
            Try again
          </Button>
        </div>
      </section>
    );
  }

  const data = home.data;
  const secondaryBanner = data.banners.find((banner) => banner.placement === "HOME_SECONDARY");
  // Banner backdrop is the admin HOME_SECONDARY banner image when set; the
  // latest stock car (named in the chip below) is the fallback backdrop.
  const secondaryCar = data.latest[0] ?? data.featured[0] ?? null;
  const secondaryCarCover = secondaryCar ? coverImage(secondaryCar) : null;
  const secondaryImage = secondaryBanner?.imageUrl ?? secondaryCarCover?.url ?? null;
  const dealership = data.settings.dealership;
  const phone = dealership.phone || site.phone;
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const whatsappNumber = dealership.whatsapp || site.whatsappNumber;

  const whyItems = [
    {
      icon: ShieldCheck,
      title: `${INSPECTION_ITEMS.length}-point inspection`,
      body: "Every car is checked on a lift against the same inspection points — engine, brakes, chassis, documents and a road test — before it is listed."
    },
    {
      icon: IndianRupee,
      title: "Transparent pricing",
      body: "One clear list price per car, shown in full rupees. The dossier travels with the car so you see the same history we do."
    },
    {
      icon: Calculator,
      title: "Finance, explained plainly",
      body: "Work an indicative budget out below before you visit. Any finance itself is arranged with a lender and subject to its approval."
    },
    {
      icon: FileCheck2,
      title: "Paperwork help",
      body: "Ownership transfer, insurance paperwork and service records are prepared with the car, not chased after the sale."
    }
  ];

  return (
    <div>
      <JsonLd
        data={organizationJsonLd(
          data.settings,
          data.showrooms,
          (founders.data ?? []).map((founder) => founder.name)
        )}
      />
      <HeroSection data={data} />

      <BrandMarquee home={data} />

      <FeaturedCarousel home={data} />

      {/* Browse by category (hidden when no category has cars in stock) */}
      {data.categories.length > 0 ? (
      <section className="border-y border-white/10 bg-surface/30">
        <div className="container-shell py-20 sm:py-24 lg:py-32">
          <SectionHeading eyebrow="Browse by category" title="Find your shape" actionLabel="All vehicles" actionTo="/collection" />
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {data.categories.map((category) => (
              <div key={category.bodyType} className="h-full">
                <Link
                  to={`/collection?bodyTypes=${category.bodyType}`}
                  className="luxury-inset group block h-full rounded-2xl border border-gold/15 bg-surface p-5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/35 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <div className="flex items-start justify-between">
                    <p className="font-serif text-2xl">{BODY_TYPE_LABELS[category.bodyType as BodyType]}</p>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 text-gold transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </div>
                  <p className="mt-2 text-xs tabular-nums text-muted">
                    {category.count} {category.count === 1 ? "vehicle" : "vehicles"} in stock
                  </p>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      ) : null}

      {/* Latest arrivals */}
      <section className="container-shell py-20 sm:py-24 lg:py-32">
        <SectionHeading eyebrow="Latest arrivals" title="Recently added" actionLabel="All vehicles" actionTo="/collection" />
        {data.latest.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {data.latest.slice(0, 6).map((car, index) => (
              <div key={car.id} className="h-full">
                <CarCard car={car} eager={index < 3} />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-8 text-center">
            <p className="font-serif text-2xl">No recent arrivals are listed at the moment.</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Tell us what you are looking for and we will let you know when it arrives.
            </p>
            <Link to="/bespoke-sourcing" className="mt-4 inline-block text-sm text-gold hover:underline">
              Send a sourcing brief
            </Link>
          </div>
        )}
      </section>

      {/* Coming soon */}
      {data.comingSoon.length > 0 ? (
        <section className="border-y border-white/10 bg-surface/30">
          <div className="container-shell py-20 sm:py-24 lg:py-32">
            <SectionHeading eyebrow="Coming soon" title="On the preparation bench" actionLabel="Notify me" actionTo="/coming-soon" />
            <div
              data-nested-scroll
              className="mt-8 flex snap-x gap-6 overflow-x-auto pb-4"
              tabIndex={0}
              aria-label="Coming soon cars"
            >
              {data.comingSoon.map((car) => (
                <div key={car.id} className="w-[85vw] max-w-[340px] shrink-0 snap-start sm:w-[340px]">
                  <CarCard car={car} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Why RCB Motors */}
      <section className="container-shell py-20 sm:py-24 lg:py-32">
        <SectionHeading eyebrow="Why RCB Motors" title="Checked before they are chosen" actionLabel="Our promise" actionTo="/about#promise" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {whyItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="h-full">
                <div className="luxury-inset h-full rounded-2xl border border-gold/15 bg-surface p-6 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/35 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                  <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/30 bg-gold/10">
                    <Icon aria-hidden="true" className="h-5 w-5 text-gold" />
                  </span>
                  <p className="mt-5 text-[0.62rem] tracking-[0.2em] text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-2 font-serif text-xl leading-snug">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sell your car banner */}
      <section className="container-shell pb-20 sm:pb-24 lg:pb-32">
        {secondaryBanner ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/10">
            {secondaryImage ? (
              <img
                src={secondaryImage}
                srcSet={
                  !secondaryBanner?.imageUrl &&
                  secondaryCarCover &&
                  secondaryCarCover.thumbnailUrl !== secondaryCarCover.url
                    ? `${secondaryCarCover.thumbnailUrl} 640w, ${secondaryCarCover.url} 1600w`
                    : undefined
                }
                sizes="100vw"
                alt=""
                aria-hidden="true"
                width={1600}
                height={900}
                loading="lazy"
                decoding="async"
                className={cn(
                  "absolute inset-0 h-full w-full object-cover",
                  secondaryBanner?.imageUrl ? "opacity-85" : "opacity-60"
                )}
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B]/75 via-[#0A0A0B]/45 to-transparent" />
            <div className="relative p-7 sm:p-10">
              <Badge variant="gold">Selling</Badge>
              <h2 className="mt-4 max-w-lg font-serif text-3xl text-[#F3F0E9]">{secondaryBanner.title}</h2>
              {secondaryBanner.subtitle ? (
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#A6A196]">{secondaryBanner.subtitle}</p>
              ) : null}
              <Link to="/sell-your-car" className={cn(buttonVariants({ variant: "primary" }), "mt-6")}>
                Request a valuation
                <ArrowRight className="h-4 w-4" />
              </Link>
              {secondaryCar ? (
                <div className="mt-5">
                  {/* No aria-label: visible IN STOCK/title/price text is the accessible name. */}
                  <Link
                    to={`/collection/${secondaryCar.slug}`}
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-xs text-[#F3F0E9] backdrop-blur transition-colors hover:border-gold/60 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                  >
                    <span className="shrink-0 uppercase tracking-[0.12em] text-[#A6A196]">In stock</span>
                    <span className="truncate">{secondaryCar.title}</span>
                    <span className="shrink-0 tabular-nums text-gold">{formatPriceCompact(secondaryCar.price)}</span>
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-surface p-7">
              <Badge variant="gold">Selling</Badge>
              <h2 className="mt-4 font-serif text-3xl">A fair figure, plainly explained.</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                We buy selected luxury cars directly and take part-exchanges. Send the details
                and we will reply with an indicative range before any inspection.
              </p>
              <Link to="/sell-your-car" className="mt-5 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-gold hover:underline">
                Request a valuation
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-2xl border border-white/10 bg-surface p-7">
              <Badge variant="outline">Sourcing</Badge>
              <h2 className="mt-4 font-serif text-3xl">One particular car in mind?</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                If you know the specification, colour and mileage ceiling you want, we will look
                for it through the owners and dealers we already work with.
              </p>
              <Link to="/bespoke-sourcing" className="mt-5 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-gold hover:underline">
                Send a brief
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>

      <EmiTeaser />

      {/* Testimonials */}
      {data.testimonials.length > 0 ? (
        <section className="container-shell py-20 sm:py-24 lg:py-32">
          <p className="eyebrow">In their words</p>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {data.testimonials.slice(0, 3).map((testimonial) => (
              <div key={testimonial.id} className="h-full">
                <figure className="luxury-inset h-full rounded-2xl border border-gold/15 bg-surface p-6 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/35 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <p aria-hidden="true" className="font-serif text-4xl leading-none text-gold/40">“</p>
                <blockquote className="mt-2 font-serif text-lg leading-relaxed text-foreground/90">
                  {testimonial.quote}
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-white/10 pt-4">
                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/30 bg-gold/10 font-serif text-sm text-gold"
                  >
                    {initials(testimonial.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{testimonial.name}</span>
                    <span className="block text-xs text-muted">
                      <span className="tracking-[0.14em] text-gold" aria-label={`Rated ${testimonial.rating} out of 5`}>
                        {"★".repeat(Math.max(0, Math.min(5, testimonial.rating)))}
                        <span aria-hidden="true" className="text-muted">
                          {"★".repeat(Math.max(0, 5 - testimonial.rating))}
                        </span>
                      </span>{" "}
                      · {testimonial.city}
                      {testimonial.carName ? ` · ${testimonial.carName}` : ""}
                    </span>
                  </span>
                </figcaption>
                </figure>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Showrooms (hidden when no showrooms are listed) */}
      {data.showrooms.length > 0 ? (
      <section id="showrooms" className="border-t border-white/10 bg-surface/30">
        <div className="container-shell py-20 sm:py-24 lg:py-32">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Visit us</p>
              <h2 className="mt-3 font-serif text-4xl leading-tight">Private viewings</h2>
            </div>
            <Link to="/showrooms" className="text-xs uppercase tracking-[0.14em] text-gold hover:underline">
              All showrooms and directions
            </Link>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {data.showrooms.map((showroom) => (
              <div key={showroom.id} className="h-full">
                <div className="luxury-inset h-full rounded-2xl border border-gold/15 bg-surface p-6 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/35 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-gold">
                  <MapPin className="h-3.5 w-3.5" />
                  {showroom.city}
                </p>
                <h3 className="mt-2 font-serif text-2xl">{showroom.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {showroom.addressLine1}
                  {showroom.addressLine2 ? `, ${showroom.addressLine2}` : ""}
                  <br />
                  {showroom.city}, {showroom.state} {showroom.pincode}
                </p>
                <p className="mt-2 text-sm text-muted">{showroom.openingHours}</p>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                  <a href={`tel:${showroom.phone.replace(/[^\d+]/g, "")}`} className="text-sm text-gold hover:underline">
                    {showroom.phone}
                  </a>
                  {showroom.mapUrl ? (
                    <a href={showroom.mapUrl} target="_blank" rel="noreferrer" className="text-sm text-gold hover:underline">
                      Open in maps
                    </a>
                  ) : null}
                </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      ) : null}

      {/* FAQ */}
      {data.faqs.length > 0 ? (
        <section className="container-shell py-20 sm:py-24 lg:py-32">
          <p className="eyebrow">Questions</p>
          <h2 className="mt-3 font-serif text-4xl leading-tight">Common questions</h2>
          <div className="mt-8 grid gap-3 lg:grid-cols-2">
            {data.faqs.slice(0, 6).map((faq) => (
              <details key={faq.id} className="group rounded-2xl border border-white/10 bg-surface p-5 transition-colors duration-300 hover:border-gold/30 open:border-gold/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-foreground marker:hidden">
                  <span>{faq.question}</span>
                  <Plus
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-gold transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none"
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}

      <GoogleReviews />

      {/* Final CTA */}
      <section className="container-shell pb-24 lg:pb-32">
        <div className="luxury-inset relative overflow-hidden rounded-3xl border border-gold/30 bg-[radial-gradient(42rem_18rem_at_85%_0%,rgb(var(--gold)/0.16),transparent_60%),linear-gradient(135deg,rgb(var(--gold)/0.10),rgb(var(--gold)/0.03)_55%,transparent)] bg-surface p-7 shadow-lift sm:p-10">
          <GoldRibbon className="absolute -right-8 -top-4 h-36 w-[26rem] opacity-30" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow">Private viewings</p>
              <h2 className="mt-3 font-serif text-4xl leading-tight">Come and see the cars.</h2>
              <div aria-hidden="true" className="mt-4 h-px w-24 bg-gold/70" />
              <p className="mt-2 max-w-lg text-sm text-muted">
                Private viewings seven days a week. Call or message and we will arrange a
                time that suits you.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a href={phoneHref} className={buttonVariants({ variant: "primary" })}>
                Call {phone}
              </a>
              <a
                href={whatsappHref(undefined, whatsappNumber)}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                <WhatsAppIcon className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
