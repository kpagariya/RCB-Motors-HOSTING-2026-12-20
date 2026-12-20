import {
  ArrowRight,
  Crown,
  DropletOff,
  FileCheck,
  Gauge,
  Gem,
  Handshake,
  ShieldCheck,
  User,
  Wrench,
  type LucideIcon
} from "lucide-react";
import { Link } from "react-router-dom";
import type { AboutContent } from "@rcbmotors/shared";
import { GoogleReviews } from "../components/public/GoogleReviews";
import { JsonLd } from "../components/seo/JsonLd";
import { Skeleton } from "../components/ui/Skeleton";
import { buttonVariants } from "../components/ui/button-variants";
import {
  useAboutContent,
  useContent,
  useFounders,
  usePageSeo
} from "../features/public/api";
import { usePageSeoEntry } from "../lib/documentMeta";
import { organizationJsonLd } from "../lib/seo";
import { cn } from "../lib/utils";

const PROMISE_ICONS: LucideIcon[] = [User, ShieldCheck, DropletOff, Gauge, Wrench, FileCheck];
const PRINCIPLE_ICONS: LucideIcon[] = [Gem, Handshake, Crown];

function nonEmpty(items: string[]): string[] {
  return items.map((item) => item.trim()).filter(Boolean);
}

export function About() {
  const aboutQuery = useAboutContent();
  const founders = useFounders();
  const content = useContent();
  const pageSeo = usePageSeo();
  usePageSeoEntry(pageSeo.data, "/about", {
    title: "About RCB Motors — Curated Luxury Automobiles",
    description:
      "Meet the people and principles behind RCB Motors, a quiet, considered way to buy a pre-owned luxury automobile."
  });

  if (aboutQuery.isPending) {
    // Hero-shaped skeleton that reserves at least the first viewport, so
    // the footer does not jump through the viewport when content lands (CLS).
    return (
      <section className="border-b border-white/10" aria-busy="true">
        <div className="container-shell min-h-[calc(100dvh-4.5rem)] py-20 sm:py-28 lg:py-32">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-6 h-24 w-2/3 max-w-xl sm:h-36" />
          <Skeleton className="mt-6 h-5 w-1/2 max-w-md" />
          <p className="sr-only">Loading about content…</p>
        </div>
      </section>
    );
  }

  const about: AboutContent | null = aboutQuery.data?.about ?? null;
  const founderList = founders.data ?? [];
  const settings = content.data?.settings;
  const showrooms = content.data?.showrooms ?? [];

  if (!about) {
    return (
      <div>
        <div className="container-shell py-16 sm:py-24">
          <p className="eyebrow">About Us</p>
          <h1 className="mt-4 max-w-3xl font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
            About Us
          </h1>
        </div>
        <GoogleReviews />
      </div>
    );
  }

  const aboutBanner = (content.data?.banners ?? []).find(
    (banner) => banner.placement === "ABOUT_HERO"
  );
  // An active ABOUT_HERO banner (Admin → Content → Banners) is the hero
  // backdrop, so banner changes populate the page; the About "Hero image"
  // field (Admin → About) is the fallback when no banner is live, then the
  // bundled photograph. Deactivate the banner to use the field instead.
  const heroSrc = aboutBanner?.imageUrl || about.heroImageUrl || "/img/about-hero.webp";
  const heroAlt = aboutBanner
    ? aboutBanner.title
    : about.heroImageUrl
      ? ""
      : "Rear detail of a black luxury car with a glowing red taillight";

  const promises = about.promises.filter((promise) => promise.title.trim() || promise.description.trim());
  const principles = about.principles.filter(
    (principle) => principle.title.trim() || principle.description.trim()
  );
  const storyParagraphs = nonEmpty(about.storyParagraphs);
  const stats = about.stats.filter((stat) => stat.value.trim() || stat.label.trim());
  const hasStory = storyParagraphs.length > 0 || about.storyBelief.trim().length > 0;

  return (
    <div>
      {settings ? (
        <JsonLd
          data={organizationJsonLd(
            settings,
            showrooms,
            founderList.map((founder) => founder.name)
          )}
        />
      ) : null}

      {/* Hero — backdrop is the live ABOUT_HERO banner (Admin → Content →
          Banners), falling back to the About "Hero image" field and then the
          bundled taillight photograph. The photo covers the whole hero (object-cover,
          never stretched) and a left scrim keeps the copy legible without
          masking part of the photo away. The gradient sits behind the photo
          so it still covers the hero if the image fails to load. */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(70rem_36rem_at_20%_-10%,rgb(var(--gold)/0.16),transparent_55%),radial-gradient(60rem_30rem_at_90%_110%,rgb(var(--gold)/0.08),transparent_50%),linear-gradient(180deg,#141416_0%,#0A0A0B_100%)]"
        />
        <img
          src={heroSrc}
          alt={heroAlt}
          aria-hidden={heroAlt ? undefined : true}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A0A0B]/60 via-[#0A0A0B]/12 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/18 via-transparent to-black/38"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(80rem_40rem_at_50%_30%,transparent_60%,rgb(7_7_10/0.14)_100%)]"
        />
        {/* The hero backdrop is dark in both themes, so its text stays on the
            dark-mode palette (like the Home hero) instead of following the
            light-mode foreground, which would be near-black on black. */}
        <div className="container-shell relative pb-10 pt-20 text-[#F3F0E9] [text-shadow:0_2px_28px_rgb(0_0_0/0.75)] sm:pb-14 sm:pt-28 lg:pb-16 lg:pt-32">
          <p className="eyebrow eyebrow-flanked">About Us</p>
          <h1 className="mt-4 max-w-3xl font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] font-medium leading-[0.98]">
            {about.heroTitle || "About Us"}
          </h1>
          {about.heroTitle ? (
            <div aria-hidden="true" className="mt-6 h-px w-24 bg-gold" />
          ) : null}
          {about.heroIntro ? (
            <p className="mt-6 max-w-2xl text-base font-medium leading-relaxed text-[#EDE8DC] sm:text-lg">
              {about.heroIntro}
            </p>
          ) : null}
        </div>
      </section>

      {/* Promise */}
      {promises.length > 0 || about.promiseClosing ? (
        <section id="promise" aria-label="Our promise" className="scroll-mt-24">
          <div className="container-shell pb-20 pt-10 sm:pb-24 sm:pt-14 lg:pb-32 lg:pt-16">
            {about.promiseTitle ? (
              <h2 className="text-center font-serif text-3xl leading-tight sm:text-4xl">
                {about.promiseTitle}
              </h2>
            ) : null}
            {promises.length > 0 ? (
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {promises.map((promise, index) => {
                  const Icon = PROMISE_ICONS[index] ?? ShieldCheck;
                  return (
                    <div
                      key={`${promise.title}-${index}`}
                      className="luxury-inset rounded-2xl border border-gold/30 bg-surface/40 p-6 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-gold/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      <Icon aria-hidden="true" className="h-7 w-7 text-gold" />
                      {promise.title ? (
                        <h3 className="mt-4 text-base font-medium text-foreground">
                          {promise.title}
                        </h3>
                      ) : null}
                      {promise.description ? (
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">
                          {promise.description}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
            {about.promiseClosing ? (
              <p className="mx-auto mt-10 max-w-3xl text-center font-serif text-xl leading-relaxed text-foreground/90">
                {about.promiseClosing}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Story */}
      {hasStory ? (
        <section aria-label="Our story" className="border-t border-white/10 bg-surface/30">
          <div className="container-shell py-20 sm:py-24 lg:py-32">
            <h2 className="font-serif text-3xl leading-tight sm:text-4xl">Our Story</h2>
            <div className="mt-8 max-w-3xl">
                {storyParagraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className="text-base leading-relaxed text-muted [&:not(:first-child)]:mt-4"
                  >
                    {paragraph}
                  </p>
                ))}
                {about.storyBelief ? (
                  <p className="mt-6 border-l-2 border-gold pl-5 font-serif text-2xl italic leading-snug text-foreground">
                    {about.storyBelief}
                  </p>
                ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* Principles */}
      {principles.length > 0 ? (
        <section aria-label="Our principles" className="container-shell py-20 sm:py-24 lg:py-32">
          <div className="grid gap-4 md:grid-cols-3">
            {principles.map((principle, index) => {
              const Icon = PRINCIPLE_ICONS[index] ?? ShieldCheck;
              return (
                <div
                  key={`${principle.title}-${index}`}
                  className="luxury-inset rounded-2xl border border-gold/30 bg-surface/40 p-6 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-gold/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <Icon aria-hidden="true" className="h-7 w-7 text-gold" />
                  {principle.title ? (
                    <h3 className="mt-4 font-serif text-xl text-foreground">{principle.title}</h3>
                  ) : null}
                  {principle.description ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      {principle.description}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Stats (only when entered in admin) */}
      {stats.length > 0 ? (
        <section aria-label="RCB Motors in numbers" className="border-t border-white/10">
          <div className="container-shell py-14">
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {stats.map((stat, index) => (
                <div key={index} className="text-center">
                  {stat.value ? (
                    <p className="gold-text-gradient font-serif text-4xl tabular-nums">{stat.value}</p>
                  ) : null}
                  {stat.label ? (
                    <p className="mt-2 text-xs uppercase tracking-[0.16em] text-muted">
                      {stat.label}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Founders teaser */}
      {founderList.length > 0 ? (
        <section aria-label="Founders" className="border-t border-white/10 bg-surface/30">
          <div className="container-shell py-20 sm:py-24 lg:py-32">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-serif text-3xl leading-tight sm:text-4xl">Founders</h2>
              <Link
                to="/our-founders"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
              >
                Our Founders
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {founderList.map((founder) => (
                <div
                  key={founder.id}
                  className="luxury-inset rounded-2xl border border-gold/15 bg-surface p-6 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-gold/35 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <p className="font-serif text-2xl">{founder.name}</p>
                  {founder.role ? (
                    <p className="mt-1 text-xs uppercase tracking-[0.16em] text-gold">
                      {founder.role}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <GoogleReviews />
    </div>
  );
}
