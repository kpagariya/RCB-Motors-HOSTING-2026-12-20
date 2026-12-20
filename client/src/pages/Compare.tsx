import { useQueries } from "@tanstack/react-query";
import { CalendarCheck, Check, GitCompareArrows, Heart, Link2, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BODY_TYPE_LABELS,
  CAR_STATUS_LABELS,
  FUEL_TYPE_LABELS,
  INSURANCE_TYPE_LABELS,
  TRANSMISSION_LABELS,
  carPublicDetailSchema,
  formatOwnerCount,
  type CarPublicDetail
} from "@rcbmotors/shared";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { MAX_COMPARE } from "../features/compare/compare";
import { useCompare } from "../features/compare/compare-context";
import { useCars, usePageSeo } from "../features/public/api";
import { useWishlist } from "../features/wishlist/wishlist-context";
import { apiGet } from "../lib/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { formatIndianNumber, formatRupees } from "../lib/format";
import { cn } from "../lib/utils";

interface CompareRow {
  label: string;
  get: (car: CarPublicDetail) => string;
  numeric?: (car: CarPublicDetail) => number | null;
  best?: "min" | "max";
}

const ROWS: CompareRow[] = [
  { label: "Price", get: (car) => formatRupees(car.price), numeric: (car) => car.price, best: "min" },
  { label: "Year", get: (car) => String(car.yearOfManufacture), numeric: (car) => car.yearOfManufacture, best: "max" },
  { label: "Kilometres", get: (car) => `${formatIndianNumber(car.kmsDriven)} km`, numeric: (car) => car.kmsDriven, best: "min" },
  { label: "Fuel", get: (car) => (car.bsNorm ? `${FUEL_TYPE_LABELS[car.fuelType]} (${car.bsNorm})` : FUEL_TYPE_LABELS[car.fuelType]) },
  { label: "Transmission", get: (car) => TRANSMISSION_LABELS[car.transmission] },
  { label: "Body type", get: (car) => BODY_TYPE_LABELS[car.bodyType] },
  { label: "Owner", get: (car) => formatOwnerCount(car.ownerCount) },
  { label: "Colour", get: (car) => car.colour },
  { label: "Registration", get: (car) => car.registrationCode },
  { label: "Engine", get: (car) => (car.engineCc > 0 ? `${formatIndianNumber(car.engineCc)} cc` : "—"), numeric: (car) => car.engineCc, best: "max" },
  { label: "Power", get: (car) => `${formatIndianNumber(car.powerBhp)} bhp`, numeric: (car) => car.powerBhp, best: "max" },
  { label: "Seats", get: (car) => String(car.seats) },
  { label: "Insurance", get: (car) => INSURANCE_TYPE_LABELS[car.insuranceType] },
  { label: "Status", get: (car) => CAR_STATUS_LABELS[car.status] },
  { label: "Features listed", get: (car) => `${car.features.length} features` }
];

export function Compare() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/compare", {
    title: "Compare Cars | RCB Motors",
    description: "Compare up to three RCB Motors cars side by side."
  });

  const [params, setParams] = useSearchParams();
  const compare = useCompare();
  const wishlist = useWishlist();
  const [pickId, setPickId] = useState("");

  const tokens = useMemo(
    () =>
      (params.get("cars") ?? "")
        .split(",")
        .map((token) => token.trim())
        .filter(Boolean)
        .slice(0, MAX_COMPARE),
    [params]
  );
  const fromUrl = tokens.length > 0;

  // Without a shareable URL, resolve the on-device shortlist to slugs once.
  const shortlistQuery = useCars({
    ids: !fromUrl && compare.ids.length > 0 ? compare.ids : ["__none__"],
    pageSize: MAX_COMPARE
  });

  useEffect(() => {
    if (fromUrl || compare.ids.length === 0 || !shortlistQuery.data) return;
    const byId = new Map(shortlistQuery.data.items.map((car) => [car.id, car]));
    const slugs = compare.ids.flatMap((id) => {
      const car = byId.get(id);
      return car ? [car.slug] : [];
    });
    if (slugs.length > 0) {
      setParams({ cars: slugs.join(",") }, { replace: true });
    }
  }, [fromUrl, compare.ids, shortlistQuery.data, setParams]);

  const detailQueries = useQueries({
    queries: tokens.map((token) => ({
      queryKey: ["public", "car", token],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        apiGet(`/cars/${token}`, carPublicDetailSchema, signal),
      enabled: fromUrl
    }))
  });

  const cars = useMemo(
    () =>
      detailQueries.flatMap((query) => (query.data ? [query.data] : [])),
    [detailQueries]
  );
  const loading = fromUrl
    ? detailQueries.some((query) => query.isPending)
    : compare.ids.length > 0 && shortlistQuery.isPending;
  const failedCount = fromUrl ? detailQueries.filter((query) => query.isError).length : 0;

  // Keep the on-device shortlist in step with the cars on screen.
  const resolvedIds = cars.map((car) => car.id).join(",");
  useEffect(() => {
    if (!fromUrl || loading || resolvedIds === "") return;
    compare.setIds(resolvedIds.split(","));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromUrl, loading, resolvedIds, compare.setIds]);

  const pickerQuery = useCars({ pageSize: 100, status: undefined });
  const pickerCars = (pickerQuery.data?.items ?? []).filter(
    (car) => !cars.some((selected) => selected.id === car.id)
  );

  const writeSelection = (nextCars: CarPublicDetail[]) => {
    compare.setIds(nextCars.map((car) => car.id));
    if (nextCars.length > 0) {
      setParams({ cars: nextCars.map((car) => car.slug).join(",") }, { replace: true });
    } else {
      setParams({}, { replace: true });
    }
  };

  const removeCar = (id: string) => writeSelection(cars.filter((car) => car.id !== id));

  const addCar = () => {
    const car = pickerCars.find((item) => item.id === pickId);
    if (!car) return;
    if (cars.length >= MAX_COMPARE) {
      toast.error(`You can compare up to ${MAX_COMPARE} cars. Remove one first.`);
      return;
    }
    const nextParams = new URLSearchParams(params);
    const nextSlugs = [...cars.map((item) => item.slug), car.slug];
    nextParams.set("cars", nextSlugs.join(","));
    compare.setIds([...cars.map((item) => item.id), car.id]);
    setParams(nextParams, { replace: true });
    setPickId("");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Compare cars at RCB Motors", url });
        return;
      }
      throw new Error("share unavailable");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied. Anyone opening it sees the same cars.");
      } catch {
        toast.error("Copy the address bar link to share this comparison.");
      }
    }
  };

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-gold">
        <GitCompareArrows aria-hidden="true" className="h-4 w-4" />
        Compare cars
      </p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Side by side, <span className="italic text-gold">plainly.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Up to three cars at once. Rows that differ are picked out in gold, and the stronger
        figure for price, year, kilometres, engine and power carries a Best mark. The address
        bar link always holds the same selection, so you can share or bookmark it.
      </p>

      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-white/10 bg-surface p-5 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs text-muted">
          Add a car to compare
          <select
            value={pickId}
            onChange={(event) => setPickId(event.target.value)}
            className="mt-1.5 h-11 w-full cursor-pointer rounded-xl border border-line/15 bg-surface-raised/70 pl-3 pr-11 text-sm font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
            aria-label="Choose a car to add to the comparison"
          >
            <option value="">Choose from the collection</option>
            {pickerCars.map((car) => (
              <option key={car.id} value={car.id}>
                {car.title} · {formatRupees(car.price)}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={addCar} disabled={!pickId || cars.length >= MAX_COMPARE}>
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add car
        </Button>
        {cars.length > 0 ? (
          <Button variant="secondary" onClick={() => void share()}>
            <Link2 aria-hidden="true" className="h-4 w-4" />
            Share link
          </Button>
        ) : null}
      </div>

      {failedCount > 0 ? (
        <p role="status" className="mt-5 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-foreground">
          {failedCount === 1
            ? "One car in this link is no longer in the collection and has been left out."
            : `${failedCount} cars in this link are no longer in the collection and have been left out.`}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="Loading comparison">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-72 w-full rounded-2xl" />
          ))}
        </div>
      ) : cars.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="mx-auto max-w-md font-serif text-2xl">Nothing to compare yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Add a car above, or use the compare icon on any car in the collection. Your
            shortlist stays on this device and appears in the tray at the bottom of the page.
          </p>
          <Link to="/collection" className="mt-5 inline-block text-sm text-gold hover:underline">
            Browse the collection
          </Link>
        </div>
      ) : (
        <div data-nested-scroll className="mt-8 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className="w-36 border-b border-white/10 p-3 align-bottom text-left">
                  <span className="text-xs font-normal uppercase tracking-[0.12em] text-muted">
                    Specification
                  </span>
                </th>
                {cars.map((car) => {
                  const cover = car.images.find((image) => image.isCover) ?? car.images[0] ?? null;
                  const saved = wishlist.has(car.id);
                  return (
                    <th key={car.id} scope="col" className="border-b border-white/10 p-3 align-top">
                      <div className="relative">
                        {cover ? (
                          <img
                            src={cover.url}
                            width={800}
                            height={500}
                            alt={cover.alt || car.title}
                            loading="lazy"
                            decoding="async"
                            className="mb-3 aspect-[16/10] w-full rounded-xl object-cover"
                          />
                        ) : (
                          <div className="mb-3 grid aspect-[16/10] w-full place-items-center rounded-xl bg-surface-raised text-xs text-muted">
                            No photo
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => removeCar(car.id)}
                          aria-label={`Remove ${car.title} from comparison`}
                          className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
                        >
                          <X aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </div>
                      <Link
                        to={`/collection/${car.slug}`}
                        className="font-serif text-lg font-medium leading-snug text-foreground hover:text-gold"
                      >
                        {car.title}
                      </Link>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted">{car.stockId}</span>
                      <span className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => wishlist.toggle(car.id)}
                          aria-pressed={saved}
                          aria-label={saved ? `Remove ${car.title} from wishlist` : `Save ${car.title} to wishlist`}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                            saved
                              ? "border-gold bg-gold font-medium text-[#17130a]"
                              : "border-white/15 text-foreground hover:border-gold/40 hover:text-gold"
                          )}
                        >
                          <Heart aria-hidden="true" className="h-3.5 w-3.5" fill={saved ? "currentColor" : "none"} />
                          {saved ? "Saved" : "Wishlist"}
                        </button>
                        {car.status !== "SOLD" ? (
                          <Link
                            to={`/book-test-drive?car=${car.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-foreground transition-colors hover:border-gold/40 hover:text-gold"
                          >
                            <CalendarCheck aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
                            Test drive
                          </Link>
                        ) : null}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const values = cars.map((car) => row.get(car));
                const differs = new Set(values).size > 1;
                let bestValue: number | null = null;
                if (row.numeric && row.best && cars.length > 1) {
                  const numbers = cars
                    .map((car) => row.numeric?.(car) ?? null)
                    .filter((value): value is number => value !== null && value > 0);
                  if (numbers.length > 1) {
                    bestValue = row.best === "min" ? Math.min(...numbers) : Math.max(...numbers);
                  }
                }
                return (
                  <tr key={row.label} className="border-b border-white/5 last:border-b-0">
                    <th
                      scope="row"
                      className="w-36 p-3 text-left align-top text-xs font-normal uppercase tracking-[0.1em] text-muted"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {differs ? (
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-gold" />
                        ) : null}
                        {row.label}
                      </span>
                      {differs ? (
                        <span className="mt-1 block text-[0.6rem] normal-case tracking-normal text-gold">
                          Differs
                        </span>
                      ) : null}
                    </th>
                    {cars.map((car, index) => {
                      const numeric = row.numeric?.(car) ?? null;
                      const isBest =
                        bestValue !== null &&
                        numeric !== null &&
                        numeric === bestValue &&
                        cars.filter((item) => (row.numeric?.(item) ?? null) === numeric).length === 1;
                      return (
                        <td
                          key={car.id}
                          className={cn(
                            "p-3 tabular-nums",
                            differs ? "bg-gold/[0.06] font-medium text-foreground" : "text-muted"
                          )}
                        >
                          <span className="inline-flex flex-wrap items-center gap-2">
                            {values[index]}
                            {isBest ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#17130a]">
                                <Check aria-hidden="true" className="h-3 w-3" />
                                Best
                              </span>
                            ) : null}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
