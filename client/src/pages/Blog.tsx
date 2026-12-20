import { ArrowUpRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import type { PublicBlogListItem } from "@rcbmotors/shared";
import { Skeleton } from "../components/ui/Skeleton";
import { useContent, usePageSeo } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { formatDate } from "../lib/format";

function BlogCard({ post }: { post: PublicBlogListItem }) {
  return (
    <Link
      to={`/blog/${post.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-lift transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-gold/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-raised">
        {post.coverImage ? (
          <img
            src={post.coverImage}
            alt={`Cover image for ${post.title}`}
            width={800}
            height={450}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : null}
        <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[#17130a]">
          {post.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="font-serif text-xl leading-snug text-foreground group-hover:text-gold">
          {post.title}
        </h2>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{post.excerpt}</p>
        <p className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-muted">
          <span>
            {post.author}
            {post.publishedAt ? ` · ${formatDate(post.publishedAt)}` : ""}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
            {post.readMinutes} min read
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
          </span>
        </p>
      </div>
    </Link>
  );
}

export function Blog() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/blog", {
    title: "Journal | RCB Motors",
    description: "Buying guides and inspection notes from the showroom floor."
  });

  const content = useContent();
  const posts = content.data?.posts ?? [];

  return (
    <div className="container-shell py-14 sm:py-18">
      <p className="eyebrow">Journal</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Notes from <span className="italic text-gold">the showroom floor.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Honest buying guides, a look at what we check before a car reaches our floor, and plain
        notes on living with a pre-owned luxury car.
      </p>

      {content.isPending ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading articles">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
              <Skeleton className="aspect-[16/10] w-full" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : content.isError ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-8" role="alert">
          <p className="font-serif text-2xl">Articles could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">The request failed. Try again in a moment.</p>
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="font-serif text-2xl">No articles are listed at the moment.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            In the meantime, the cars themselves are on the{" "}
            <Link to="/collection" className="text-gold hover:underline">collection page</Link>.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {posts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
