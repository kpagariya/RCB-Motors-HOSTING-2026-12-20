import {
  Armchair,
  ArrowLeft,
  BatteryCharging,
  Calendar,
  CalendarCheck,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Fuel,
  Gauge,
  GitCompareArrows,
  Hash,
  Heart,
  KeyRound,
  Lightbulb,
  Navigation,
  Phone,
  Settings2,
  Share2,
  ShieldCheck,
  Snowflake,
  Speaker,
  Sparkles,
  Sun,
  User,
  X,
  type LucideIcon
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BODY_TYPE_LABELS,
  CAR_STATUS_LABELS,
  FUEL_TYPE_LABELS,
  INSURANCE_TYPE_LABELS,
  TRANSMISSION_LABELS,
  formatOwnerCount,
  type CarPublicDetail
} from "@rcbmotors/shared";
import { CarCard } from "../components/public/CarCard";
import { Button } from "../components/ui/Button";
import { buttonVariants } from "../components/ui/button-variants";
import { Modal } from "../components/ui/Modal";
import { Skeleton } from "../components/ui/Skeleton";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { EmiCalculator } from "../features/cars/EmiCalculator";
import { EnquireForm } from "../features/cars/EnquireForm";
import { CarGallery } from "../features/cars/CarGallery";
import { TestDriveForm } from "../features/cars/TestDriveForm";
import { MAX_COMPARE } from "../features/compare/compare";
import { useCompare } from "../features/compare/compare-context";
import { useCar, useCars, useSettings } from "../features/public/api";
import { useWishlist } from "../features/wishlist/wishlist-context";
import { ApiError, apiPost } from "../lib/api";
import {
  formatDate,
  formatIndianNumber,
  formatPrice,
  formatRupees
} from "../lib/format";
import { readRecentlyViewedIds, recordRecentlyViewed } from "../lib/recentlyViewed";
import { site, whatsappHref } from "../lib/site";
import { cn } from "../lib/utils";

const viewParser = {
  parse: (value: unknown) => value as { success: boolean }
};

function absoluteUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return typeof window === "undefined" ? url : `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

function featureIcon(feature: string): LucideIcon {
  const text = feature.toLowerCase();
  if (text.includes("sunroof") || text.includes("panoramic")) return Sun;
  if (/(audio|speaker|sound|harman|bose|levinson)/.test(text)) return Speaker;
  if (/(leather|seat|massage|ventilated|heated|cooled)/.test(text)) return Armchair;
  if (/(camera|360|surround view|parking)/.test(text)) return Camera;
  if (/(navig|carplay|android auto|head-up|hud|display)/.test(text)) return Navigation;
  if (/(charg|battery|electric|ev |plug)/.test(text)) return BatteryCharging;
  if (/(climate|air conditioning|cooling|zoned)/.test(text)) return Snowflake;
  if (/(airbag|safety|brake|blind spot|lane|traction|stability)/.test(text)) return ShieldCheck;
  if (/(suspension|drive mode|dynamic|damping)/.test(text)) return Settings2;
  if (/(keyless|key |lock|unlock|remote)/.test(text)) return KeyRound;
  if (/(light|matrix|led|lamp|beam)/.test(text)) return Lightbulb;
  return Sparkles;
}

/** Remove a trailing "till 2027" style phrase when a real valid-till date follows. */
function servicePackageLabel(data: CarPublicDetail): string | null {
  const text = data.servicePackage?.trim();
  if (!text && !data.servicePackageValidTill) return null;
  const base =
    text && data.servicePackageValidTill
      ? text.replace(/\s*(?:valid\s*)?(?:till|until|upto|up to)\s+.*$/i, "").trim() || text
      : (text ?? "");
  return data.servicePackageValidTill
    ? `${base} · valid till ${formatDate(data.servicePackageValidTill)}`.trim()
    : base;
}

function inspectionScoreLabel(items: CarPublicDetail["inspectionItems"]): string {
  const passed = items.filter((item) => item.result === "PASS").length;
  const percent = items.length > 0 ? Math.round((passed / items.length) * 100) : 0;
  return `${passed} of ${items.length} passed (${percent}%)`;
}

export function CarDetail() {
  const { slug } = useParams();
  const car = useCar(slug);
  const settings = useSettings();
  const wishlist = useWishlist();
  const compare = useCompare();
  const [testDriveOpen, setTestDriveOpen] = useState(false);
  const compareIds = compare.ids;
  const [recentIds, setRecentIds] = useState<string[]>(() => readRecentlyViewedIds());

  const data = car.data;

  // Replay the heart pop only when this car becomes wishlisted.
  const [heartPop, setHeartPop] = useState(0);
  const wasWishlisted = useRef(false);
  useEffect(() => {
    const saved = data ? wishlist.has(data.id) : false;
    if (saved && !wasWishlisted.current) setHeartPop((key) => key + 1);
    wasWishlisted.current = saved;
  }, [data, wishlist]);
  const sameMake = useCars({ make: data?.make, pageSize: 12 });
  const sameBody = useCars({
    bodyTypes: data ? [data.bodyType] : undefined,
    pageSize: 12
  });
  const recentQuery = useCars({
    ids: recentIds.length > 0 ? recentIds : ["__none__"],
    pageSize: 8
  });

  const loadedId = data?.id;
  const loadedSlug = data?.slug;
  useEffect(() => {
    if (!loadedId || !loadedSlug) return;
    setRecentIds(recordRecentlyViewed(loadedId));
    // Count the view once per browser session for this car.
    const key = `rcb-viewed:${loadedId}`;
    try {
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, "1");
        void apiPost(`/cars/${loadedSlug}/view`, {}, viewParser).catch(() => {
          try {
            window.sessionStorage.removeItem(key);
          } catch {
            // Best effort; the next visit will retry.
          }
        });
      }
    } catch {
      // Session storage unavailable; skip counting rather than break the page.
    }
  }, [loadedId, loadedSlug]);

  const cover = data ? (data.images.find((image) => image.isCover) ?? data.images[0] ?? null) : null;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const canonical = data ? `${origin}/collection/${data.slug}` : "";
  const seoTitle = data
    ? data.seoTitle.trim()
      ? data.seoTitle.trim() === data.title
        ? `${data.title} for sale | RCB Motors`
        : data.seoTitle.trim()
      : `${data.title} for sale | RCB Motors`
    : "Vehicle | RCB Motors";
  const seoDescription = data
    ? data.seoDescription.trim() ||
      `${data.title} for sale at ${formatRupees(data.price)} (${data.stockId}) — ${data.yearOfManufacture}, ${formatIndianNumber(data.kmsDriven)} km, ${FUEL_TYPE_LABELS[data.fuelType]}. Inspected and documented at RCB Motors.`
    : "View this vehicle at RCB Motors.";
  const ogImage = absoluteUrl(data?.ogImage ?? cover?.url ?? null);

  const jsonLd = data
    ? {
        "@context": "https://schema.org",
        "@type": "Vehicle",
        name: data.title,
        brand: { "@type": "Brand", name: data.make },
        model: data.model,
        sku: data.stockId,
        url: canonical,
        image: ogImage ? [ogImage] : undefined,
        productionDate: String(data.yearOfManufacture),
        color: data.colour,
        fuelType: FUEL_TYPE_LABELS[data.fuelType],
        mileageFromOdometer: {
          "@type": "QuantitativeValue",
          value: data.kmsDriven,
          unitCode: "KMT"
        },
        vehicleEngine: {
          "@type": "EngineSpecification",
          engineDisplacement: {
            "@type": "QuantitativeValue",
            value: data.engineCc,
            unitCode: "CMQ"
          }
        },
        offers: {
          "@type": "Offer",
          url: canonical,
          priceCurrency: "INR",
          price: data.price,
          availability:
            data.status === "SOLD"
              ? "https://schema.org/SoldOut"
              : data.status === "RESERVED"
                ? "https://schema.org/LimitedAvailability"
                : data.status === "COMING_SOON"
                  ? "https://schema.org/PreOrder"
                  : "https://schema.org/InStock",
          itemCondition: "https://schema.org/UsedCondition"
        }
      }
    : null;

  if (car.isPending) {
    return (
      <div className="container-shell py-10 sm:py-14" aria-busy="true">
        <Helmet>
          <title>Vehicle | RCB Motors</title>
        </Helmet>
        <Skeleton className="h-5 w-48" />
        <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
            <div className="mt-3 flex gap-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-16 w-20 rounded-lg" />
              ))}
            </div>
            <Skeleton className="mt-10 h-64 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-96 w-full rounded-2xl lg:sticky lg:top-24" />
        </div>
        <p className="sr-only">Loading vehicle…</p>
      </div>
    );
  }

  if (car.isError || !data) {
    const status = car.error instanceof ApiError ? car.error.status : null;
    return (
      <div className="animate-fade-in container-shell py-20 motion-reduce:animate-none">
        <Helmet>
          <title>Page not found | RCB Motors</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-serif text-3xl sm:text-4xl">That vehicle could not be found.</h1>
        <p className="mt-3 max-w-xl text-muted">
          It may have been sold and removed from the collection, or the link may be incorrect.
          Browse the current stock instead.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/collection" className={buttonVariants({ variant: "primary" })}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to collection
          </Link>
          {status !== 404 ? (
            <Button variant="secondary" onClick={() => void car.refetch()}>
              Try again
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const price = formatPrice(data.price);
  const sold = data.status === "SOLD";
  const reserved = data.status === "RESERVED";
  const comingSoon = data.status === "COMING_SOON";
  const whatsappNumber = settings.data?.dealership.whatsapp ?? site.whatsappNumber;
  const phoneDisplay = settings.data?.dealership.phone ?? site.phone;
  const phoneHref = `tel:${phoneDisplay.replace(/[^\d+]/g, "")}`;
  const whatsappMessage = `Hello RCB Motors, I am interested in the ${data.title} (${data.stockId}) listed at ${formatRupees(data.price)}.\n${canonical}`;
  const whatsappLink = whatsappHref(whatsappMessage, whatsappNumber);
  const inCompare = compareIds.includes(data.id);

  const keyFacts = [
    { icon: Calendar, label: "Year", value: String(data.yearOfManufacture) },
    { icon: Gauge, label: "Kilometres", value: `${formatIndianNumber(data.kmsDriven)} km` },
    { icon: Fuel, label: "Fuel", value: FUEL_TYPE_LABELS[data.fuelType] },
    { icon: User, label: "Owner", value: formatOwnerCount(data.ownerCount) },
    { icon: Hash, label: "Registration", value: data.registrationCode }
  ];

  const insuranceLabel = data.insuranceValidTill
    ? `${INSURANCE_TYPE_LABELS[data.insuranceType]} · valid till ${formatDate(data.insuranceValidTill)}`
    : INSURANCE_TYPE_LABELS[data.insuranceType];

  const dossierRows: Array<[string, string]> = [
    ["Make/Model", `${data.make} ${data.model}`],
    ["Variant", data.variant],
    ["Owner", formatOwnerCount(data.ownerCount)],
    ["Year of manufacture", String(data.yearOfManufacture)],
    ["Year of registration", String(data.yearOfRegistration)],
    ["Fuel", data.bsNorm.trim() ? `${FUEL_TYPE_LABELS[data.fuelType]} (${data.bsNorm.trim()})` : FUEL_TYPE_LABELS[data.fuelType]],
    ["Registration", data.registrationCode],
    ["KMs driven", `${formatIndianNumber(data.kmsDriven)} km`],
    ["Insurance", insuranceLabel],
    ["Service package", servicePackageLabel(data) ?? ""],
    ["Transmission", TRANSMISSION_LABELS[data.transmission]],
    ["Colour", data.colour],
    ["Body type", BODY_TYPE_LABELS[data.bodyType]],
    ["Engine", data.engineCc > 0 ? `${formatIndianNumber(data.engineCc)} cc` : ""],
    ["Power", data.powerBhp > 0 ? `${formatIndianNumber(data.powerBhp)} bhp` : ""],
    ["Seats", data.seats > 0 ? String(data.seats) : ""]
  ].filter((row): row is [string, string] => (row[1] ?? "").trim().length > 0);

  // RCB Assurance lists only the items ticked for this car in admin;
  // the whole section is hidden when nothing is ticked.
  const assuranceItems: string[] = [
    ...(data.nonAccidental ? ["Non Accidental"] : []),
    ...(data.nonFlooded ? ["Non Flooded"] : []),
    ...(data.genuineKms ? ["Genuine Kilometres"] : []),
    ...(data.serviceHistory ? ["Service History"] : []),
    ...(data.cleanPaperwork ? ["Clean Paperwork"] : [])
  ];

  const inspectionPassed = data.inspectionItems.filter((item) => item.result === "PASS").length;
  const inspectionPercent =
    data.inspectionItems.length > 0
      ? Math.round((inspectionPassed / data.inspectionItems.length) * 100)
      : 0;

  const similarCars = (() => {
    const seen = new Set<string>([data.id]);
    const merged = [];
    for (const item of [...(sameMake.data?.items ?? []), ...(sameBody.data?.items ?? [])]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
      if (merged.length >= 4) break;
    }
    return merged;
  })();

  const recentById = new Map((recentQuery.data?.items ?? []).map((item) => [item.id, item]));
  const recentCars = recentIds
    .filter((id) => id !== data.id)
    .flatMap((id) => {
      const item = recentById.get(id);
      return item ? [item] : [];
    })
    .slice(0, 4);

  const toggleCompare = () => {
    const status = compare.toggle(data.id);
    if (status === "full") {
      toast.error(`You can compare up to ${MAX_COMPARE} cars. Remove one first.`);
    } else if (status === "added") {
      toast.success("Added to compare.");
    }
  };

  const shareCar = async () => {
    const shareData = {
      title: data.title,
      text: `${data.title} — ${formatRupees(data.price)} at RCB Motors`,
      url: canonical
    };
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Fall through to the WhatsApp fallback.
      }
    }
    window.open(
      whatsappHref(`${shareData.text}\n${shareData.url}`, whatsappNumber),
      "_blank",
      "noopener,noreferrer"
    );
  };

  const scrollToEnquiry = () => {
    const target = document.getElementById("enquire");
    if (!target) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => {
      target.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
    }, reduceMotion ? 0 : 450);
  };

  const statusBadgeClass = sold
    ? "bg-white/10 text-foreground"
    : reserved
      ? "bg-gold/15 text-gold"
      : comingSoon
        ? "border border-gold/40 text-gold"
        : "bg-gold text-[#17130a]";

  const actionButtonClass =
    "inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70";

  return (
    <div className="pb-4">
      <Helmet>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <meta property="og:type" content="product" />
        <meta property="og:title" content={seoTitle} />
        <meta property="og:description" content={seoDescription} />
        <meta property="og:url" content={canonical} />
        {ogImage ? <meta property="og:image" content={ogImage} /> : null}
        <meta property="product:price:amount" content={String(data.price)} />
        <meta property="product:price:currency" content="INR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={seoTitle} />
        <meta name="twitter:description" content={seoDescription} />
        {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}
        <link rel="canonical" href={canonical} />
        {jsonLd ? (
          <script type="application/ld+json">{JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>
        ) : null}
      </Helmet>

      <div className="container-shell py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-muted">
            <li>
              <Link to="/" className="transition-colors hover:text-gold">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link to="/collection" className="transition-colors hover:text-gold">
                Our Collection
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li aria-current="page" className="max-w-[16rem] truncate normal-case tracking-normal text-foreground sm:max-w-md">
              {data.title}
            </li>
          </ol>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="min-w-0">
            <CarGallery images={data.images} title={data.title} />

            <dl
              aria-label="Key facts"
              className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
            >
              {keyFacts.map((fact) => {
                const Icon = fact.icon;
                return (
                  <div
                    key={fact.label}
                    className="luxury-inset rounded-xl border border-gold/15 bg-surface p-3.5"
                  >
                    <dt className="flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.1em] text-muted">
                      <Icon aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
                      {fact.label}
                    </dt>
                    <dd className="mt-1 truncate text-sm tabular-nums text-foreground" title={fact.value}>
                      {fact.value}
                    </dd>
                  </div>
                );
              })}
            </dl>

            {data.description.trim() ? (
              <section aria-labelledby="description-heading" className="mt-10">
                <h2 id="description-heading" className="font-serif text-2xl">
                  Description
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">
                  {data.description.trim()}
                </p>
                {data.warrantyText?.trim() ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    <span className="font-medium text-foreground">Warranty:</span> {data.warrantyText.trim()}
                  </p>
                ) : null}
              </section>
            ) : data.warrantyText?.trim() ? (
              <p className="mt-10 text-sm leading-relaxed text-muted">
                <span className="font-medium text-foreground">Warranty:</span> {data.warrantyText.trim()}
              </p>
            ) : null}

            <section aria-labelledby="dossier-heading" className="mt-10">
              <h2 id="dossier-heading" className="font-serif text-2xl">
                Vehicle dossier
              </h2>
              <div data-nested-scroll className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
                <table className="w-full min-w-[26rem] border-collapse text-sm">
                  <tbody>
                    {dossierRows.map(([label, value]) => (
                      <tr key={label} className="border-b border-white/10 last:border-b-0">
                        <th
                          scope="row"
                          className="w-44 px-4 py-3 text-left align-top text-xs font-normal uppercase tracking-[0.1em] text-muted"
                        >
                          {label}
                        </th>
                        <td className="px-4 py-3 text-right tabular-nums text-foreground">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {assuranceItems.length > 0 ? (
              <section aria-labelledby="assurance-heading" className="mt-10">
                <h2 id="assurance-heading" className="font-serif text-2xl">
                  RCB Assurance
                </h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {assuranceItems.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2.5 rounded-xl border border-gold/25 bg-surface px-3.5 py-2.5 text-sm text-foreground"
                    >
                      <span
                        aria-hidden="true"
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold/15"
                      >
                        <Check className="h-3.5 w-3.5 text-gold" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.features.length > 0 ? (
              <section aria-labelledby="features-heading" className="mt-10">
                <h2 id="features-heading" className="font-serif text-2xl">
                  Features
                </h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {data.features.map((feature) => {
                    const Icon = featureIcon(feature);
                    return (
                      <li
                        key={feature}
                        className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-surface px-3.5 py-2.5 text-sm text-muted"
                      >
                        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                        {feature}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {data.inspectionItems.length > 0 ? (
              <section aria-labelledby="inspection-heading" className="mt-10">
                <h2 id="inspection-heading" className="font-serif text-2xl">
                  Inspection report
                </h2>
                <div className="mt-4 rounded-2xl border border-white/10 bg-surface p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm text-muted">
                      Score:{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {inspectionScoreLabel(data.inspectionItems)}
                      </span>
                    </p>
                    <p className="text-sm tabular-nums text-gold">{inspectionPercent}%</p>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Inspection pass score"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={inspectionPercent}
                    aria-valuetext={inspectionScoreLabel(data.inspectionItems)}
                    className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
                  >
                    <div
                      className="h-full w-full origin-left rounded-full bg-gold transition-transform duration-500 ease-out motion-reduce:transition-none"
                      style={{ transform: `scaleX(${inspectionPercent / 100})` }}
                    />
                  </div>
                </div>
                <ul className="mt-3 space-y-2">
                  {data.inspectionItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-surface px-4 py-3"
                    >
                      <div>
                        <p className="text-sm text-foreground">{item.name}</p>
                        {item.note ? <p className="mt-0.5 text-xs text-muted">{item.note}</p> : null}
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 text-xs font-medium",
                          item.result === "PASS" ? "text-emerald-500 dark:text-emerald-400" : "text-red-500 dark:text-red-400"
                        )}
                      >
                        {item.result === "PASS" ? (
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        ) : (
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                        {item.result === "PASS" ? "Pass" : "Fail"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {data.documents.length > 0 ? (
              <section aria-labelledby="documents-heading" className="mt-10">
                <h2 id="documents-heading" className="font-serif text-2xl">
                  Documents available
                </h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {data.documents.map((document) => (
                    <li
                      key={document}
                      className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-surface px-3.5 py-2.5 text-sm text-muted"
                    >
                      <FileText aria-hidden="true" className="h-4 w-4 shrink-0 text-gold" />
                      {document}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {!sold && data.price > 0 ? <EmiCalculator price={data.price} /> : null}

            <div className="mt-10">
              <Link to="/collection" className={buttonVariants({ variant: "secondary" })}>
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                Back to collection
              </Link>
            </div>
          </div>

          <aside aria-label="Vehicle summary and actions" className="lg:sticky lg:top-24 lg:self-start">
            <div
              data-nested-scroll
              className="luxury-inset rounded-2xl border border-gold/20 bg-surface p-6 shadow-lift lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-[0.16em] text-muted">{data.stockId}</p>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[0.7rem] uppercase tracking-[0.12em]",
                    statusBadgeClass
                  )}
                >
                  {CAR_STATUS_LABELS[data.status]}
                </span>
              </div>
              <h1 className="mt-2 font-serif text-[1.7rem] leading-tight">{data.title}</h1>
              {data.showroom?.name ? (
                <p className="mt-2 text-xs text-muted">
                  At {data.showroom.name}
                  {data.showroom.city ? `, ${data.showroom.city}` : ""}
                </p>
              ) : null}

              <div className="mt-5 border-t border-white/10 pt-5">
                <p className="gold-text-gradient font-serif text-[2.35rem] font-medium leading-none tabular-nums">
                  {price.headline}
                </p>
                <p className="mt-2 text-sm tabular-nums text-muted">{price.full}</p>
                {data.hasPriceDropped && data.previousPrice ? (
                  <p className="mt-1 text-xs tabular-nums text-muted">
                    <span className="uppercase tracking-[0.12em]">Price dropped from </span>
                    <span className="line-through">{formatRupees(data.previousPrice)}</span>
                  </p>
                ) : null}
              </div>

              {sold ? (
                <div className="mt-6 rounded-xl border border-white/10 bg-surface-raised p-4">
                  <p className="font-medium text-foreground">This car has found its home.</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    It is marked sold. Tell us what you are looking for and we will source
                    something similar.
                  </p>
                  <Link to="/bespoke-sourcing" className="mt-3 inline-block text-sm text-gold hover:underline">
                    Start a sourcing request
                  </Link>
                </div>
              ) : (
                <>
                  {reserved ? (
                    <p role="status" className="mt-5 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm leading-relaxed text-foreground">
                      This car is currently reserved. Enquire and we will confirm whether it is
                      still available or when it may return to the collection.
                    </p>
                  ) : null}
                  {comingSoon ? (
                    <p role="status" className="mt-5 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm leading-relaxed text-foreground">
                      This car is coming soon to the collection. Enquire to register your
                      interest ahead of its arrival, or{" "}
                      <Link to={`/coming-soon?car=${data.slug}`} className="font-medium text-gold hover:underline">
                        ask us to notify you
                      </Link>{" "}
                      the moment it is ready.
                    </p>
                  ) : null}
                  <div id="enquire" className="scroll-mt-28">
                    <EnquireForm car={data} reserved={reserved} />
                  </div>
                </>
              )}

              <div className="mt-4 grid gap-2">
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(actionButtonClass, "border border-gold/50 text-gold hover:bg-gold/10")}
                >
                  <WhatsAppIcon aria-hidden="true" className="h-4 w-4" />
                  WhatsApp about this car
                </a>
                <a href={phoneHref} className={cn(actionButtonClass, "border border-white/15 text-foreground hover:border-gold/40 hover:text-gold")}>
                  <Phone aria-hidden="true" className="h-4 w-4 text-gold" />
                  Call {phoneDisplay}
                </a>
                {!sold ? (
                  <button
                    type="button"
                    onClick={() => setTestDriveOpen(true)}
                    className={cn(actionButtonClass, "border border-white/15 text-foreground hover:border-gold/40 hover:text-gold")}
                  >
                    <CalendarCheck aria-hidden="true" className="h-4 w-4 text-gold" />
                    Book a test drive
                  </button>
                ) : null}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => wishlist.toggle(data.id)}
                  aria-pressed={wishlist.has(data.id)}
                  className={cn(
                    actionButtonClass,
                    "px-2 text-xs",
                    wishlist.has(data.id)
                      ? "border-gold bg-gold font-medium text-[#17130a]"
                      : "border-white/15 text-foreground hover:border-gold/40 hover:text-gold"
                  )}
                >
                  <span key={heartPop} className={cn("inline-flex shrink-0", heartPop > 0 && "animate-heart-pop motion-reduce:animate-none")}>
                    <Heart aria-hidden="true" className="h-4 w-4 shrink-0" fill={wishlist.has(data.id) ? "currentColor" : "none"} />
                  </span>
                  {wishlist.has(data.id) ? "Saved" : "Wishlist"}
                </button>
                <button
                  type="button"
                  onClick={() => void shareCar()}
                  className={cn(actionButtonClass, "px-2 text-xs border border-white/15 text-foreground hover:border-gold/40 hover:text-gold")}
                >
                  <Share2 aria-hidden="true" className="h-4 w-4 shrink-0" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={toggleCompare}
                  aria-pressed={inCompare}
                  className={cn(
                    actionButtonClass,
                    "px-2 text-xs",
                    inCompare
                      ? "border-gold bg-gold font-medium text-[#17130a]"
                      : "border-white/15 text-foreground hover:border-gold/40 hover:text-gold"
                  )}
                >
                  <GitCompareArrows aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {inCompare ? "Compared" : "Compare"}
                </button>
              </div>

              {compareIds.length > 0 ? (
                <Link
                  to="/compare"
                  className="mt-3 block w-full text-center text-xs font-medium uppercase tracking-[0.12em] text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                >
                  View comparison ({compareIds.length})
                </Link>
              ) : null}
            </div>
          </aside>
        </div>

        {similarCars.length > 0 ? (
          <section aria-labelledby="similar-heading" className="mt-16">
            <h2 id="similar-heading" className="font-serif text-3xl">
              Similar cars
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {similarCars.map((item) => (
                <CarCard key={item.id} car={item} />
              ))}
            </div>
          </section>
        ) : null}

        {recentCars.length > 0 ? (
          <section aria-labelledby="recent-heading" className="mt-14">
            <h2 id="recent-heading" className="font-serif text-2xl">
              Recently viewed
            </h2>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {recentCars.map((item) => (
                <CarCard key={item.id} car={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="sticky bottom-0 z-40 border-t border-white/10 bg-surface/95 backdrop-blur lg:hidden">
        <div
          className="container-shell flex items-center gap-2 py-2.5"
          style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium tabular-nums text-gold">{price.headline}</p>
            <p className="truncate text-[0.68rem] tabular-nums text-muted">{price.full}</p>
          </div>
          <a
            href={whatsappLink}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp about this car"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/50 text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <WhatsAppIcon aria-hidden="true" className="h-5 w-5" />
          </a>
          <a
            href={phoneHref}
            aria-label={`Call RCB Motors about this car`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <Phone aria-hidden="true" className="h-5 w-5 text-gold" />
          </a>
          {sold ? (
            <button
              type="button"
              onClick={() => void shareCar()}
              aria-label="Share this car"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              <Share2 aria-hidden="true" className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={scrollToEnquiry}
              className="h-11 shrink-0 rounded-full bg-[linear-gradient(135deg,#f1d98a_0%,#d4a93c_48%,#c49a2b_100%)] px-4 text-sm font-semibold text-[#17130a] shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Enquire
            </button>
          )}
        </div>
      </div>

      <Modal
        open={testDriveOpen}
        onOpenChange={setTestDriveOpen}
        title="Book a test drive"
        description={`${data.title} · ${data.stockId}`}
      >
        <TestDriveForm
          car={{
            id: data.id,
            title: data.title,
            stockId: data.stockId,
            showroomId: data.showroom?.id,
            showroomName: data.showroom?.name
          }}
          onDone={() => setTestDriveOpen(false)}
        />
      </Modal>
    </div>
  );
}
