import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CarCard } from "../components/public/CarCard";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { usePageSeo, useSoldCars } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";

const PAGE_SIZE = 12;

export function SoldCars() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/sold-cars", {
    title: "Sold Cars Archive | RCB Motors",
    description: "A record of cars that have found their homes through RCB Motors."
  });

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [queryText, setQueryText] = useState("");
  const query = useSoldCars(page, PAGE_SIZE, queryText || undefined);

  const total = query.data?.total ?? 0;
  const totalPages = query.data?.totalPages ?? 0;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQueryText(search.trim());
    setPage(1);
  };

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="eyebrow">Sold cars archive</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Found their homes, <span className="italic text-gold">kept on record.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Every car below has been sold through RCB Motors. The archive stays public as a record
        of what passes through the showroom — open any car to see its dossier, or tell us what
        you are looking for and we will source something similar.
      </p>

      <form onSubmit={submitSearch} className="mt-8 flex max-w-xl items-center gap-2 rounded-full border border-white/10 bg-surface-raised px-4 py-2.5 focus-within:border-gold/40">
        <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
        <label htmlFor="sold-search" className="sr-only">Search the sold archive</label>
        <input
          id="sold-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search make, model or stock ID"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted/70"
        />
        <button type="submit" className="shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70">
          Search
        </button>
      </form>

      <p className="mt-6 text-sm tabular-nums text-muted" aria-live="polite">
        <span className="font-medium text-foreground">{total}</span>{" "}
        {total === 1 ? "car" : "cars"} in the archive
      </p>

      {query.isPending ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading sold cars">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-8" role="alert">
          <p className="font-serif text-2xl">The archive could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">The request failed. Try again in a moment.</p>
          <Button variant="secondary" className="mt-5" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : total === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="font-serif text-2xl">
            {queryText ? "No sold cars match that search." : "The archive is empty for now."}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            {queryText
              ? "Try a make, model or stock ID such as RCB-0001."
              : "Cars sold through RCB Motors will be kept here as a record."}
          </p>
          {queryText ? (
            <Button
              variant="secondary"
              className="mt-5"
              onClick={() => {
                setSearch("");
                setQueryText("");
                setPage(1);
              }}
            >
              Clear search
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {(query.data?.items ?? []).map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
          {totalPages > 1 ? (
            <nav aria-label="Archive pagination" className="mt-10 flex items-center justify-between gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Previous
              </Button>
              <p className="text-sm tabular-nums text-muted">
                Page {page} of {totalPages}
              </p>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </nav>
          ) : null}
        </>
      )}

      <div className="mt-12 rounded-2xl border border-gold/25 bg-gold/[0.06] p-7">
        <p className="font-serif text-2xl">Looking for something similar?</p>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
          Sold cars are gone, but the same models appear through our buyers and owners. Send a
          sourcing brief and we will look for your specification.
        </p>
        <Link to="/bespoke-sourcing" className="mt-4 inline-block text-sm text-gold hover:underline">
          Start a sourcing request
        </Link>
      </div>
    </div>
  );
}
