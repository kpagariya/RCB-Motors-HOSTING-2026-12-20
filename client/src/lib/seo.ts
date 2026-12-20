import type { ShowroomPublic, SiteSettings } from "@rcbmotors/shared";
import { canonicalFor, siteOrigin } from "./documentMeta";

/**
 * Structured-data builders. Kept in one place so the JSON-LD shapes stay
 * consistent wherever they are rendered (home, showrooms, FAQ, journal).
 */

type JsonLdObject = Record<string, unknown>;

function dealershipAddress(settings: SiteSettings): JsonLdObject {
  return {
    "@type": "PostalAddress",
    addressLocality: settings.dealership.address,
    addressCountry: "IN"
  };
}

function showroomAddress(showroom: ShowroomPublic): JsonLdObject {
  return {
    "@type": "PostalAddress",
    streetAddress: [showroom.addressLine1, showroom.addressLine2].filter(Boolean).join(", "),
    addressLocality: showroom.city,
    addressRegion: showroom.state,
    postalCode: showroom.pincode,
    addressCountry: "IN"
  };
}

/**
 * Organization + AutoDealer (LocalBusiness) graph for the home and
 * showrooms pages, built only from settings/showroom data that is already
 * public. Empty socials and a missing logo URL are omitted, never invented.
 */
export function organizationJsonLd(
  settings: SiteSettings,
  showrooms: ShowroomPublic[],
  founderNames: string[] = []
): JsonLdObject {
  const origin = siteOrigin();
  const { dealership } = settings;
  const sameAs = Object.values(dealership.socials).filter(
    (url): url is string => typeof url === "string" && url.trim().length > 0
  );

  const organization: JsonLdObject = {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: dealership.name || "RCB Motors",
    url: `${origin}/`,
    telephone: dealership.phone || undefined,
    email: dealership.email || undefined,
    ...(dealership.logoUrl
      ? { logo: /^https?:\/\//i.test(dealership.logoUrl) ? dealership.logoUrl : canonicalFor(dealership.logoUrl) }
      : {}),
    address: dealershipAddress(settings),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(founderNames.length > 0
      ? { founder: founderNames.map((name) => ({ "@type": "Person", name })) }
      : {})
  };

  const dealers: JsonLdObject[] =
    showrooms.length > 0
      ? showrooms.map((showroom) => ({
          "@type": "AutoDealer",
          "@id": `${origin}/showrooms#${showroom.slug}`,
          name: showroom.name,
          url: `${origin}/showrooms`,
          telephone: showroom.phone || undefined,
          ...(showroom.email ? { email: showroom.email } : {}),
          address: showroomAddress(showroom),
          ...(showroom.openingHours ? { openingHours: showroom.openingHours } : {}),
          parentOrganization: { "@id": `${origin}/#organization` }
        }))
      : [
          {
            "@type": "AutoDealer",
            "@id": `${origin}/#dealership`,
            name: dealership.name || "RCB Motors",
            url: `${origin}/`,
            telephone: dealership.phone || undefined,
            ...(dealership.email ? { email: dealership.email } : {}),
            address: dealershipAddress(settings),
            ...(dealership.openingHours ? { openingHours: dealership.openingHours } : {}),
            parentOrganization: { "@id": `${origin}/#organization` }
          }
        ];

  return {
    "@context": "https://schema.org",
    "@graph": [organization, ...dealers]
  };
}

/** FAQPage graph from the same FAQ records the page renders. */
export function faqJsonLd(
  faqs: Array<{ question: string; answer: string }>
): JsonLdObject | null {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer }
    }))
  };
}

/** BlogPosting graph for a journal article. */
export function articleJsonLd(input: {
  title: string;
  description: string;
  image: string | null;
  author: string;
  publishedAt: string | null;
  canonical: string;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.title,
    description: input.description,
    ...(input.image ? { image: [input.image] } : {}),
    author: { "@type": "Person", name: input.author },
    ...(input.publishedAt ? { datePublished: input.publishedAt } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": input.canonical },
    publisher: { "@type": "Organization", name: "RCB Motors", url: `${siteOrigin()}/` }
  };
}
