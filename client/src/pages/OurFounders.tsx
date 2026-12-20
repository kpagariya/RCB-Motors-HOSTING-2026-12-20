import type { FounderPublic } from "@rcbmotors/shared";
import { Phone } from "lucide-react";
import { GoldRibbon } from "../components/public/GoldRibbon";
import { WhatsAppIcon } from "../components/ui/WhatsAppIcon";
import { JsonLd } from "../components/seo/JsonLd";
import { Skeleton } from "../components/ui/Skeleton";
import { useFounders, usePageSeo, useSettings } from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { organizationJsonLd } from "../lib/seo";
import { cn } from "../lib/utils";

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("");
}

function FounderSection({ founder, index }: { founder: FounderPublic; index: number }) {
  const reversed = index % 2 === 1;
  const bio = founder.bio.map((paragraph) => paragraph.trim()).filter(Boolean);
  const stats = founder.stats.filter((stat) => stat.value.trim() || stat.label.trim());
  const hasFollowingContent =
    founder.headline.trim().length > 0 ||
    bio.length > 0 ||
    stats.length > 0 ||
    founder.quote.trim().length > 0 ||
    Boolean(founder.phone?.trim());

  return (
    <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
      <div className={cn(reversed && "lg:order-2")}>
        {founder.photoUrl ? (
          <img
            src={founder.photoUrl}
            alt={founder.name}
            loading="lazy"
            decoding="async"
            className="luxury-inset aspect-[4/3] w-full rounded-2xl border border-gold/20 object-cover shadow-lift lg:aspect-[4/5]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="grid aspect-[4/3] w-full place-items-center rounded-2xl border border-gold/30 bg-[radial-gradient(30rem_20rem_at_50%_0%,rgb(var(--gold)/0.14),transparent_60%),linear-gradient(180deg,#141416,#0A0A0B)] lg:aspect-[4/5]"
          >
            <div className="text-center">
              <p className="gold-text-gradient font-serif text-7xl sm:text-8xl">{initials(founder.name)}</p>
              <div className="mx-auto mt-5 h-px w-16 bg-gold/60" />
            </div>
          </div>
        )}
      </div>

      <div className={cn("min-w-0", reversed && "lg:order-1")}>
        {founder.role ? (
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold">{founder.role}</p>
        ) : null}
        <h2 className="mt-2 font-serif text-4xl leading-tight sm:text-5xl">{founder.name}</h2>
        {founder.tagline ? (
          <p className="mt-3 font-serif text-lg italic text-gold sm:text-xl">{founder.tagline}</p>
        ) : null}
        {hasFollowingContent ? (
          <div aria-hidden="true" className="mt-6 h-px w-20 bg-gold" />
        ) : null}
        {founder.headline ? (
          <p className="mt-6 font-serif text-2xl leading-snug">{founder.headline}</p>
        ) : null}
        {bio.map((paragraph, paragraphIndex) => (
          <p
            key={paragraphIndex}
            className="mt-4 text-base leading-relaxed text-muted [&:not(:first-of-type)]:mt-4"
          >
            {paragraph}
          </p>
        ))}
        {stats.length > 0 ? (
          <div className="mt-7 flex flex-wrap gap-3">
            {stats.map((stat, statIndex) => (
              <div
                key={statIndex}
                className="luxury-inset rounded-xl border border-gold/30 bg-surface/60 px-4 py-3"
              >
                {stat.value ? (
                  <p className="gold-text-gradient font-serif text-2xl leading-none tabular-nums">
                    {stat.value}
                  </p>
                ) : null}
                {stat.label ? (
                  <p className="mt-1.5 text-xs text-muted">{stat.label}</p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        {founder.phone?.trim() ? (
          <div className="mt-8">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold">Contact</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={`tel:${founder.phone.replace(/[^+\d]/g, "")}`}
                className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-2 text-sm font-medium tabular-nums text-foreground transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <Phone aria-hidden="true" className="h-4 w-4 text-gold" />
                {founder.phone}
              </a>
              <a
                href={`https://wa.me/${founder.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-2 text-sm font-medium tabular-nums text-foreground transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <WhatsAppIcon className="h-4 w-4 text-gold" />
                WhatsApp
              </a>
            </div>
          </div>
        ) : null}
        {founder.quote ? (
          <blockquote className="mt-8 border-l-2 border-gold pl-5">
            <p className="font-serif text-2xl italic leading-snug text-foreground sm:text-3xl">
              “{founder.quote}”
            </p>
            {founder.quoteAttribution ? (
              <cite className="mt-3 block text-xs not-italic uppercase tracking-[0.16em] text-muted">
                {founder.quoteAttribution}
              </cite>
            ) : null}
          </blockquote>
        ) : null}
      </div>
    </article>
  );
}

export function OurFounders() {
  const founders = useFounders();
  const settings = useSettings();
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/our-founders", {
    title: "Our Founders | RCB Motors",
    description:
      "Meet the founders of RCB Motors — the people behind our curated pre-owned luxury cars in Mumbai."
  });

  const founderList = founders.data ?? [];

  return (
    <div>
      {settings.data ? (
        <JsonLd
          data={organizationJsonLd(
            settings.data,
            [],
            founderList.map((founder) => founder.name)
          )}
        />
      ) : null}

      <div className="relative overflow-hidden">
        <GoldRibbon className="absolute -right-16 top-6 h-44 w-[32rem] opacity-35" />
        <div className="container-shell relative pt-20 sm:pt-24 lg:pt-28">
          <p className="eyebrow eyebrow-flanked">RCB Motors</p>
          <h1 className="mt-4 font-serif text-[clamp(2.6rem,6vw,4.8rem)] font-medium leading-none">
            Our Founders
          </h1>
          <div aria-hidden="true" className="hairline mt-6 h-px w-28" />
        </div>
      </div>

      {founders.isPending ? (
        <div className="container-shell py-16" aria-busy="true">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl lg:aspect-[16/7]" />
          <Skeleton className="mt-8 h-5 w-40" />
          <Skeleton className="mt-4 h-12 w-2/3 max-w-md" />
          <p className="sr-only">Loading our founders…</p>
        </div>
      ) : founderList.length > 0 ? (
        <div className="container-shell space-y-24 py-20 sm:py-24 lg:space-y-32 lg:py-28">
          {founderList.map((founder, index) => (
            <FounderSection key={founder.id} founder={founder} index={index} />
          ))}
        </div>
      ) : (
        <div className="container-shell py-16">
          <p className="text-base text-muted">No founder profiles are listed at the moment.</p>
        </div>
      )}
    </div>
  );
}
