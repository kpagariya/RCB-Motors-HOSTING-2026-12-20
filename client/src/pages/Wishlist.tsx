import { Heart, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { CarCard } from "../components/public/CarCard";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/Skeleton";
import { useCars, usePageSeo } from "../features/public/api";
import { useWishlist } from "../features/wishlist/wishlist-context";
import { usePageSeoEntry } from "../lib/documentMeta";

export function Wishlist() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/wishlist", {
    title: "Your Wishlist | RCB Motors",
    description: "The cars you have saved on this device, in one place."
  });

  const wishlist = useWishlist();
  const query = useCars({
    ids: wishlist.ids.length > 0 ? wishlist.ids : ["__none__"],
    pageSize: 100
  });

  // Keep the visitor's save order and drop anything removed a moment ago.
  const byId = new Map((query.data?.items ?? []).map((car) => [car.id, car]));
  const cars = wishlist.ids.flatMap((id) => {
    const car = byId.get(id);
    return car ? [car] : [];
  });

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-gold">
        <Heart aria-hidden="true" className="h-4 w-4" fill="currentColor" />
        Wishlist
      </p>
      <h1 className="mt-4 text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Your shortlist, <span className="italic text-gold">kept here.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Cars you save with the heart live on this device — no account needed. They stay here
        when you leave and come back.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <p className="text-sm tabular-nums text-muted" aria-live="polite">
          <span className="font-medium text-foreground">{wishlist.count}</span>{" "}
          {wishlist.count === 1 ? "car" : "cars"} saved
        </p>
        {wishlist.count > 0 ? (
          <button
            type="button"
            onClick={wishlist.clear}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:border-gold/40 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Clear wishlist
          </button>
        ) : null}
      </div>

      {wishlist.count > 0 && query.isPending ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading wishlist">
          {wishlist.ids.map((id) => (
            <div key={id} className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-5 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError && wishlist.count > 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-8" role="alert">
          <p className="font-serif text-2xl">Your wishlist could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">The request failed. Your saved cars are still on this device.</p>
          <Button variant="secondary" className="mt-5" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : cars.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <Heart aria-hidden="true" className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-4 font-serif text-2xl">
            {wishlist.count === 0 ? "Nothing saved yet." : "Those cars are no longer in the collection."}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Tap the heart on any car and it will be kept here. Compare up to three side by side
            from the same card.
          </p>
          <Link to="/collection" className="mt-5 inline-block text-sm text-gold hover:underline">
            Browse the collection
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {cars.map((car) => (
            <CarCard key={car.id} car={car} />
          ))}
        </div>
      )}
    </div>
  );
}
