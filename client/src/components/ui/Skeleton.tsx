import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-shimmer rounded-xl bg-[linear-gradient(90deg,rgb(var(--fg)/0.06)_25%,rgb(var(--fg)/0.12)_37%,rgb(var(--fg)/0.06)_63%)] bg-[length:400%_100%] motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  );
}

/**
 * Card-shaped placeholder matching CarCard geometry (4:3 image, eyebrow,
 * two-line title, meta line, price row) so loading never shifts layout.
 * Used consistently on Home and Collection.
 */
export function CarCardSkeleton({ variant = "grid" }: { variant?: "grid" | "list" }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex overflow-hidden rounded-2xl border border-white/10 bg-surface",
        variant === "grid" ? "flex-col" : "flex-col sm:flex-row"
      )}
    >
      <Skeleton
        className={cn(
          "rounded-none",
          variant === "grid" ? "aspect-[4/3] w-full" : "aspect-[4/3] w-full sm:w-56 sm:shrink-0 lg:w-64"
        )}
      />
      <div className="flex flex-1 flex-col p-5">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="mt-3 h-6 w-4/5" />
        <Skeleton className="mt-2 h-6 w-3/5" />
        <Skeleton className="mt-3 h-4 w-1/2" />
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  );
}
