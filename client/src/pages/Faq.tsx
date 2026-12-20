import { ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useContent, usePageSeo } from "../features/public/api";
import { JsonLd } from "../components/seo/JsonLd";
import { usePageSeoEntry } from "../lib/documentMeta";
import { faqJsonLd } from "../lib/seo";
import { cn } from "../lib/utils";

export function Faq() {
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/faq", {
    title: "Frequently Asked Questions | RCB Motors",
    description: "Answers about inspection, buying, finance, paperwork and warranty."
  });

  const content = useContent();
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const faqs = useMemo(() => {
    const all = content.data?.faqs ?? [];
    const term = search.trim().toLowerCase();
    return term
      ? all.filter(
          (faq) =>
            faq.question.toLowerCase().includes(term) ||
            faq.answer.toLowerCase().includes(term) ||
            faq.category.toLowerCase().includes(term)
        )
      : all;
  }, [content.data, search]);

  const groups = useMemo(() => {
    const grouped = new Map<string, typeof faqs>();
    for (const faq of faqs) {
      const list = grouped.get(faq.category) ?? [];
      list.push(faq);
      grouped.set(faq.category, list);
    }
    return [...grouped.entries()];
  }, [faqs]);

  return (
    <div className="container-shell py-14 sm:py-18">
      <JsonLd data={faqJsonLd(content.data?.faqs ?? [])} />
      <p className="eyebrow">Questions</p>
      <h1 className="mt-4 max-w-3xl text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
        Asked often, <span className="italic text-gold">answered plainly.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted">
        Inspection, buying, finance, paperwork and warranty — the questions buyers ask us most.
        Anything missing, call or write and we will answer directly.
      </p>

      <label className="mt-8 flex max-w-xl items-center gap-2 rounded-full border border-white/10 bg-surface-raised px-4 py-2.5 focus-within:border-gold/40">
        <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
        <span className="sr-only">Search questions</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search questions"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted/70"
        />
      </label>

      {content.isPending ? (
        <p className="mt-10 text-sm text-muted" aria-live="polite">Loading questions…</p>
      ) : content.isError ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-8" role="alert">
          <p className="font-serif text-2xl">Questions could not be loaded.</p>
          <p className="mt-2 text-sm text-muted">
            Call or message us and we will answer in person.{" "}
            <Link to="/contact" className="text-gold hover:underline">Contact page</Link>
          </p>
        </div>
      ) : faqs.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-white/10 bg-surface p-10 text-center">
          <p className="font-serif text-2xl">No questions match that search.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Try a shorter word, or ask us directly.
          </p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-4 text-sm text-gold hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <nav aria-label="FAQ categories" className="lg:sticky lg:top-24 lg:self-start">
            <ul className="flex flex-wrap gap-2 lg:flex-col lg:items-start">
              {groups.map(([category, items]) => (
                <li key={category}>
                  <a
                    href={`#faq-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-muted transition-colors hover:border-gold/40 hover:text-gold"
                  >
                    {category}
                    <span className="tabular-nums text-gold">{items.length}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 hidden max-w-xs text-sm leading-relaxed text-muted lg:block">
              Still unsure about something?{" "}
              <Link to="/contact" className="text-gold hover:underline">
                Send us a message
              </Link>{" "}
              and a person will reply.
            </p>
          </nav>

          <div className="space-y-10">
            {groups.map(([category, items]) => (
              <section key={category} id={`faq-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="scroll-mt-28">
                <h2 className="font-serif text-2xl">{category}</h2>
                <div className="mt-4 space-y-2.5">
                  {items.map((faq) => {
                    const open = openId === faq.id;
                    return (
                      <div key={faq.id} className="overflow-hidden rounded-xl border border-white/10 bg-surface">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`faq-answer-${faq.id}`}
                          id={`faq-button-${faq.id}`}
                          onClick={() => setOpenId(open ? null : faq.id)}
                          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-medium text-foreground transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold/70"
                        >
                          {faq.question}
                          <ChevronDown
                            aria-hidden="true"
                            className={cn("h-4 w-4 shrink-0 text-gold transition-transform motion-reduce:transition-none", open && "rotate-180")}
                          />
                        </button>
                        {open ? (
                          <p
                            id={`faq-answer-${faq.id}`}
                            role="region"
                            aria-labelledby={`faq-button-${faq.id}`}
                            className="whitespace-pre-line border-t border-white/10 px-5 py-4 text-sm leading-relaxed text-muted"
                          >
                            {faq.answer}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
