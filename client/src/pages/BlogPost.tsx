import { ArrowLeft, ChevronRight, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { buttonVariants } from "../components/ui/button-variants";
import { Skeleton } from "../components/ui/Skeleton";
import { useBlogPost, useContent } from "../features/public/api";
import { formatDate } from "../lib/format";
import { articleJsonLd } from "../lib/seo";

/** Renders **bold** spans inside a plain-text paragraph. */
function RichText({ text }: { text: string }): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={index}>{part}</span>
    )
  );
}

/**
 * Renders the journal's plain-text format: ## headings, numbered and
 * bulleted lists, and paragraphs separated by blank lines.
 */
function ArticleBody({ content }: { content: string }) {
  const blocks: ReactNode[] = [];
  const paragraphs = content.split(/\n\s*\n/);

  paragraphs.forEach((paragraph, paragraphIndex) => {
    const lines = paragraph.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) return;

    const ordered: string[] = [];
    const flushOrdered = (keyPrefix: string) => {
      if (ordered.length === 0) return;
      blocks.push(
        <ol key={`${keyPrefix}-list`} className="space-y-2">
          {ordered.map((item, index) => (
            <li key={index} className="flex gap-3 text-base leading-relaxed text-muted">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-gold/40 text-xs font-semibold tabular-nums text-gold">
                {index + 1}
              </span>
              <span>{RichText({ text: item })}</span>
            </li>
          ))}
        </ol>
      );
      ordered.length = 0;
    };

    lines.forEach((line, lineIndex) => {
      const key = `${paragraphIndex}-${lineIndex}`;
      if (line.startsWith("## ")) {
        flushOrdered(key);
        blocks.push(
          <h2 key={key} className="mt-4 font-serif text-2xl leading-snug">
            {RichText({ text: line.slice(3) })}
          </h2>
        );
      } else if (line.startsWith("### ")) {
        flushOrdered(key);
        blocks.push(
          <h3 key={key} className="mt-2 font-serif text-xl leading-snug">
            {RichText({ text: line.slice(4) })}
          </h3>
        );
      } else if (/^\d+[.)]\s+/.test(line)) {
        ordered.push(line.replace(/^\d+[.)]\s+/, ""));
      } else if (line.startsWith("- ") || line.startsWith("• ")) {
        flushOrdered(key);
        blocks.push(
          <p key={key} className="flex gap-3 text-base leading-relaxed text-muted">
            <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
            <span>{RichText({ text: line.slice(2) })}</span>
          </p>
        );
      } else {
        flushOrdered(key);
        blocks.push(
          <p key={key} className="text-base leading-relaxed text-muted">
            {RichText({ text: line })}
          </p>
        );
      }
    });
    flushOrdered(`${paragraphIndex}-end`);
  });

  return <div className="space-y-4">{blocks}</div>;
}

export function BlogPost() {
  const { slug } = useParams();
  const post = useBlogPost(slug);
  const content = useContent();

  if (post.isPending) {
    return (
      <div className="container-shell py-14" aria-busy="true">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-6 h-14 w-3/4 max-w-2xl" />
        <Skeleton className="mt-8 aspect-[16/8] w-full rounded-2xl" />
        <div className="mx-auto mt-10 max-w-3xl space-y-4">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </div>
        <p className="sr-only">Loading article…</p>
      </div>
    );
  }

  if (post.isError || !post.data) {
    return (
      <div className="container-shell py-20">
        <Helmet>
          <title>Article not found | RCB Motors</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-serif text-3xl sm:text-4xl">That article could not be found.</h1>
        <p className="mt-3 max-w-xl text-muted">
          It may have been moved or unpublished. The journal index has everything currently live.
        </p>
        <Link to="/blog" className="mt-6 inline-flex">
          <span className={buttonVariants({ variant: "primary" })}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to the journal
          </span>
        </Link>
      </div>
    );
  }

  const data = post.data;
  const title = data.seoTitle?.trim() || `${data.title} | RCB Motors`;
  const description = data.seoDescription?.trim() || data.excerpt;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const canonical = `${origin}/blog/${data.slug}`;
  const ogImage = data.coverImage
    ? /^https?:\/\//i.test(data.coverImage)
      ? data.coverImage
      : `${origin}${data.coverImage.startsWith("/") ? "" : "/"}${data.coverImage}`
    : null;

  const related = (content.data?.posts ?? [])
    .filter((item) => item.slug !== data.slug)
    .sort((a, b) => Number(b.category === data.category) - Number(a.category === data.category))
    .slice(0, 3);

  return (
    <div className="container-shell py-12 sm:py-16">
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        {ogImage ? <meta property="og:image" content={ogImage} /> : null}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}
        <link rel="canonical" href={canonical} />
        <script type="application/ld+json">
          {JSON.stringify(
            articleJsonLd({
              title: data.title,
              description,
              image: ogImage,
              author: data.author,
              publishedAt: data.publishedAt,
              canonical
            })
          ).replace(/</g, "\\u003c")}
        </script>
      </Helmet>

      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-muted">
          <li>
            <Link to="/" className="hover:text-gold">Home</Link>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li>
            <Link to="/blog" className="hover:text-gold">Journal</Link>
          </li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="max-w-[14rem] truncate normal-case tracking-normal text-foreground sm:max-w-md">
            {data.title}
          </li>
        </ol>
      </nav>

      <header className="mx-auto mt-10 max-w-3xl text-center">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-gold">{data.category}</p>
        <h1 className="mt-4 font-serif text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.05]">{data.title}</h1>
        <p className="mt-5 text-sm text-muted">
          {data.author}
          {data.publishedAt ? ` · ${formatDate(data.publishedAt)}` : ""}
          <span className="inline-flex items-center gap-1.5">
            {" · "}
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-gold" />
            {data.readMinutes} min read
          </span>
        </p>
      </header>

      {data.coverImage ? (
        <img
          src={data.coverImage}
          alt={`Cover image for ${data.title}`}
          width={1600}
          height={800}
          fetchPriority="high"
          decoding="async"
          className="mx-auto mt-10 aspect-[16/8] w-full max-w-5xl rounded-2xl border border-white/10 object-cover"
        />
      ) : null}

      <article className="mx-auto mt-12 max-w-3xl">
        <ArticleBody content={data.content} />
      </article>

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mx-auto mt-16 max-w-5xl">
          <h2 id="related-heading" className="font-serif text-2xl">
            Keep reading
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <Link
                key={item.id}
                to={`/blog/${item.slug}`}
                className="group rounded-2xl border border-white/10 bg-surface p-5 transition-colors hover:border-gold/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-gold">{item.category}</p>
                <p className="mt-2 font-serif text-lg leading-snug text-foreground group-hover:text-gold">{item.title}</p>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{item.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
