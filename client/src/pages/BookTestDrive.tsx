import { CalendarCheck, CarFront, Home, IdCard, MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CAR_STATUS_LABELS } from "@rcbmotors/shared";
import { TestDriveForm } from "../features/cars/TestDriveForm";
import { useContent, useCars, usePageSeo } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { formatRupees } from "../lib/format";

export function BookTestDrive() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/book-test-drive", {
    title: "Book a Test Drive | RCB Motors",
    description: "Book a test drive at a showroom or at home."
  });

  const [params] = useSearchParams();
  const carsQuery = useCars({ pageSize: 100 });
  const content = useContent();
  const [selectedId, setSelectedId] = useState<string>("");

  const cars = useMemo(
    () => (carsQuery.data?.items ?? []).filter((car) => car.status !== "SOLD"),
    [carsQuery.data]
  );

  // Deep links from a vehicle page pre-select that car.
  useEffect(() => {
    if (selectedId || cars.length === 0) return;
    const slug = params.get("car");
    const carId = params.get("carId");
    const match = cars.find((car) => car.slug === slug || car.id === carId);
    if (match) setSelectedId(match.id);
  }, [cars, params, selectedId]);

  const selected = cars.find((car) => car.id === selectedId);
  const showrooms = (content.data?.showrooms ?? []).map((showroom) => ({
    id: showroom.id,
    name: showroom.name,
    city: showroom.city
  }));

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-gold">
        <CalendarCheck aria-hidden="true" className="h-4 w-4" />
        Book a test drive
      </p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Drive it before <span className="italic text-gold">you decide.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Choose a car, a date and a time slot — at one of our showrooms, or brought to your home.
        We confirm every request by phone before the visit.
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8">
          <label className="text-xs text-muted" htmlFor="test-drive-car">
            Choose a car
          </label>
          <select
            id="test-drive-car"
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            className="mt-1.5 h-11 w-full cursor-pointer rounded-xl border border-line/15 bg-surface-raised/70 pl-3 pr-11 text-sm font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
          >
            <option value="">Choose from the collection</option>
            {cars.map((car) => (
              <option key={car.id} value={car.id}>
                {car.title} · {formatRupees(car.price)} · {CAR_STATUS_LABELS[car.status]}
              </option>
            ))}
          </select>

          {carsQuery.isPending ? (
            <p className="mt-6 text-sm text-muted" aria-live="polite">Loading the collection…</p>
          ) : carsQuery.isError ? (
            <div className="mt-6" role="alert">
              <p className="text-sm text-muted">The collection could not be loaded.</p>
              <button
                type="button"
                onClick={() => void carsQuery.refetch()}
                className="mt-2 text-sm text-gold hover:underline"
              >
                Try again
              </button>
            </div>
          ) : selected ? (
            <div className="mt-6">
              <TestDriveForm
                key={selected.id}
                car={{
                  id: selected.id,
                  title: selected.title,
                  stockId: selected.stockId,
                  showroomId: undefined,
                  showroomName: undefined
                }}
                showrooms={showrooms}
              />
            </div>
          ) : (
            <p className="mt-6 text-sm leading-relaxed text-muted">
              Pick a car above and the booking form will appear here. Looking for a particular
              specification?{" "}
              <Link to="/bespoke-sourcing" className="text-gold hover:underline">
                Send a sourcing brief
              </Link>
              .
            </p>
          )}
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl">
              <IdCard aria-hidden="true" className="h-5 w-5 text-gold" />
              What to carry
            </h2>
            <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted">
              <li>A valid driving licence for the car&apos;s fuel and transmission type.</li>
              <li>Photo ID, in case we need to complete a test-drive form at the showroom.</li>
              <li>For a home visit, an address we can reach comfortably — add it in the notes.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl">
              <CarFront aria-hidden="true" className="h-5 w-5 text-gold" />
              At the showroom, or at your home
            </h2>
            <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              Showroom drives start from the car&apos;s home showroom, with time to look over the
              paperwork afterwards.
            </p>
            <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted">
              <Home aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              Home visits bring the car to you within the showroom&apos;s usual travel area. We
              confirm the address and route by phone first.
            </p>
            <Link to="/showrooms" className="mt-4 inline-block text-sm text-gold hover:underline">
              Showroom addresses and directions
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
