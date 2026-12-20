import { useEffect } from "react";

function upsertMeta(selector: string, attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function upsertCanonical(href: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

export function siteOrigin(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Absolute canonical URL for a path on the current origin. */
export function canonicalFor(path: string): string {
  return `${siteOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Lightweight document metadata without an extra dependency. Sets the title,
 * meta description, a self-referencing canonical (defaults to the current
 * path, so filtered listing URLs canonicalise to the clean page) and the
 * Open Graph / Twitter tags. Pages rendered with data (vehicle, article)
 * use react-helmet-async directly and set the same tags with richer values.
 */
export function useDocumentMeta(input: {
  title: string;
  description?: string;
  ogImage?: string | null;
  canonical?: string;
}) {
  const { title, description, ogImage } = input;
  const canonical = input.canonical ?? (typeof window === "undefined" ? "" : window.location.href);

  useEffect(() => {
    document.title = title;

    if (description) {
      upsertMeta('meta[name="description"]', "name", "description", description);
      upsertMeta('meta[property="og:description"]', "property", "og:description", description);
      upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", description);
    }

    upsertMeta('meta[property="og:title"]', "property", "og:title", title);
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", title);
    upsertMeta('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");

    if (canonical) {
      upsertCanonical(canonical.split(/[?#]/)[0] ?? canonical);
      upsertMeta('meta[property="og:url"]', "property", "og:url", canonical.split(/[?#]/)[0] ?? canonical);
    }

    if (ogImage) {
      const absolute = /^https?:\/\//i.test(ogImage) ? ogImage : canonicalFor(ogImage);
      upsertMeta('meta[property="og:image"]', "property", "og:image", absolute);
      upsertMeta('meta[name="twitter:image"]', "name", "twitter:image", absolute);
    }
  }, [title, description, ogImage, canonical]);
}

/** Resolves a page's SEO entry from the API, falling back to the supplied copy. */
export function usePageSeoEntry(
  pages: Array<{ path: string; title: string; description: string; ogImage: string | null }> | undefined,
  path: string,
  fallback: { title: string; description: string }
) {
  const entry = pages?.find((page) => page.path === path);
  useDocumentMeta({
    title: entry?.title || fallback.title,
    description: entry?.description || fallback.description,
    ogImage: entry?.ogImage ?? null,
    canonical: canonicalFor(path)
  });
}
