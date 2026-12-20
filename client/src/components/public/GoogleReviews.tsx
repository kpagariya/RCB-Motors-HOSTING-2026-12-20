import { Star } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReviewPublic } from "@rcbmotors/shared";
import { useReviews, useSettings } from "../../features/public/api";
import { cn } from "../../lib/utils";
import { buttonVariants } from "../ui/button-variants";

/** Google "G" drawn as a simple inline SVG text mark with a multi-colour gradient. */
function GoogleGMark() {
  const gradientId = `google-g-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="35%" stopColor="#EA4335" />
          <stop offset="62%" stopColor="#FBBC05" />
          <stop offset="100%" stopColor="#34A853" />
        </linearGradient>
      </defs>
      <text
        x="24"
        y="35"
        textAnchor="middle"
        fontSize="34"
        fontWeight="700"
        fontFamily="Arial, Helvetica, sans-serif"
        fill={`url(#${gradientId})`}
      >
        G
      </text>
    </svg>
  );
}

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-hidden="true">
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={
            index < Math.round(rating)
              ? "h-3.5 w-3.5 fill-gold text-gold"
              : "h-3.5 w-3.5 text-muted"
          }
        />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: ReviewPublic }) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;
    setOverflows(element.scrollHeight > element.clientHeight + 1);
  }, [review.text, expanded]);

  const initial = review.authorName.trim().slice(0, 1).toUpperCase() || "?";

  return (
    <article className="flex w-[85vw] max-w-[340px] shrink-0 snap-start flex-col rounded-2xl border border-gold/20 bg-surface p-5 sm:w-[340px]">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/35 bg-gold/10 font-serif text-lg text-gold"
        >
          {initial}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{review.authorName}</p>
          <p className="mt-0.5 flex items-center gap-2">
            <Stars rating={review.rating} />
            <span className="sr-only">{review.rating} of 5 stars</span>
          </p>
        </div>
      </div>
      {review.reviewDate ? (
        <p className="mt-3 text-xs text-muted">{review.reviewDate}</p>
      ) : null}
      <p
        ref={textRef}
        className={cn(
          "mt-2 text-sm leading-relaxed text-foreground/85",
          !expanded && "line-clamp-5"
        )}
      >
        {review.text}
      </p>
      {overflows || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-3 self-start text-xs font-medium uppercase tracking-[0.12em] text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}
    </article>
  );
}

/**
 * Google reviews block (Home + About). Hidden entirely when reviews are
 * switched off in settings or there are no visible reviews.
 */
export function GoogleReviews() {
  const reviews = useReviews();
  const settings = useSettings();

  if (reviews.isPending || settings.isPending) return null;
  if (reviews.isError || settings.isError) return null;

  const list = reviews.data ?? [];
  const siteSettings = settings.data;
  if (!siteSettings?.showReviews || list.length === 0) return null;

  const showAggregate =
    siteSettings.googleRating !== null &&
    siteSettings.googleRating !== undefined &&
    siteSettings.googleReviewCount !== null &&
    siteSettings.googleReviewCount !== undefined;
  const reviewsUrl = siteSettings.googleReviewsUrl.trim();
  const writeReviewUrl = siteSettings.googleWriteReviewUrl.trim();

  return (
    <section aria-labelledby="google-reviews-heading" className="container-shell py-16 sm:py-20">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <GoogleGMark />
        <h2 id="google-reviews-heading" className="font-serif text-3xl leading-tight sm:text-4xl">
          Google reviews
        </h2>
        {showAggregate ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <Stars rating={siteSettings.googleRating ?? 0} />
            <span className="font-medium tabular-nums text-foreground">
              {(siteSettings.googleRating ?? 0).toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {siteSettings.googleReviewCount}{" "}
              {siteSettings.googleReviewCount === 1 ? "review" : "reviews"}
            </span>
          </p>
        ) : null}
      </div>

      <div
        data-nested-scroll
        tabIndex={0}
        aria-label="Customer reviews from Google"
        className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4"
      >
        {list.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {reviewsUrl || writeReviewUrl ? (
        <div className="mt-2 flex flex-wrap gap-3">
          {reviewsUrl ? (
            <a
              href={reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              Read all reviews on Google
            </a>
          ) : null}
          {writeReviewUrl ? (
            <a
              href={writeReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "primary" })}
            >
              Write a review
            </a>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
