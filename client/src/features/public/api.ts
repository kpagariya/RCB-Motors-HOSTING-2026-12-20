import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  carFiltersSchema,
  carPublicDetailSchema,
  carPublicListResponseSchema,
  publicBlogPostSchema,
  publicContentSchema,
  publicHomeSchema,
  publicPageSeoListSchema,
  clientPublicSchema,
  founderPublicSchema,
  reviewPublicSchema,
  siteContentSchema,
  siteSettingsSchema,
  type CarFilters,
  type CarListQuery,
  type CarPublicDetail,
  type CarPublicListResponse,
  type PublicBlogPost,
  type ClientPublic,
  type FounderPublic,
  type PublicContent,
  type PublicHome,
  type PublicPageSeo,
  type ReviewPublic,
  type SiteContent,
  type SiteSettings
} from "@rcbmotors/shared";
import { apiGet } from "../../lib/api";

export function publicCarQueryString(filters: Partial<CarListQuery>): string {
  const params = new URLSearchParams();
  const entries: Array<[string, unknown]> = [
    ["q", filters.q],
    ["featured", filters.featured],
    ["status", filters.status],
    ["make", filters.make],
    ["model", filters.model],
    ["colour", filters.colour],
    ["ownerCount", filters.ownerCount],
    ["makes", filters.makes?.join(",")],
    ["models", filters.models?.join(",")],
    ["colours", filters.colours?.join(",")],
    ["ownerCounts", filters.ownerCounts?.join(",")],
    ["ids", filters.ids?.join(",")],
    ["bodyTypes", filters.bodyTypes?.join(",")],
    ["fuelTypes", filters.fuelTypes?.join(",")],
    ["transmissions", filters.transmissions?.join(",")],
    ["yearMin", filters.yearMin],
    ["yearMax", filters.yearMax],
    ["kmsMin", filters.kmsMin],
    ["kmsMax", filters.kmsMax],
    ["priceMin", filters.priceMin],
    ["priceMax", filters.priceMax],
    ["sort", filters.sort],
    ["order", filters.order],
    ["page", filters.page],
    ["pageSize", filters.pageSize]
  ];
  for (const [key, value] of entries) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function useCars(filters: Partial<CarListQuery>) {
  return useQuery<CarPublicListResponse>({
    queryKey: ["public", "cars", filters],
    queryFn: ({ signal }) =>
      apiGet(
        `/cars${publicCarQueryString(filters)}`,
        carPublicListResponseSchema,
        signal
      )
  });
}

export function useCar(slug: string | undefined) {
  return useQuery<CarPublicDetail>({
    queryKey: ["public", "car", slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) => apiGet(`/cars/${slug}`, carPublicDetailSchema, signal)
  });
}

/**
 * Live facet counts/ranges for the collection filters. Pass `makes` to scope
 * every facet (used for the dependent brand → model list).
 */
export function useCarFilters(makes?: string[]) {
  const scoped = makes && makes.length > 0 ? makes : undefined;
  return useQuery<CarFilters>({
    queryKey: ["public", "car-filters", scoped ?? []],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams();
      if (scoped) params.set("makes", scoped.join(","));
      const qs = params.toString();
      return apiGet(`/cars/filters${qs ? `?${qs}` : ""}`, carFiltersSchema, signal);
    }
  });
}

export function useHome() {
  return useQuery<PublicHome>({
    queryKey: ["public", "home"],
    queryFn: ({ signal }) => apiGet("/home", publicHomeSchema, signal)
  });
}

export function useSettings() {
  return useQuery<SiteSettings>({
    queryKey: ["public", "settings"],
    queryFn: ({ signal }) => apiGet("/settings", siteSettingsSchema, signal)
  });
}

export function useContent() {
  return useQuery<PublicContent>({
    queryKey: ["public", "content"],
    queryFn: ({ signal }) => apiGet("/content", publicContentSchema, signal)
  });
}

export function usePageSeo() {
  return useQuery<PublicPageSeo>({
    queryKey: ["public", "seo", "pages"],
    queryFn: ({ signal }) => apiGet("/seo/pages", publicPageSeoListSchema, signal)
  });
}

/** Sold-cars archive (always returns SOLD cars, regardless of the collection setting). */
export function useSoldCars(page = 1, pageSize = 12, q?: string) {
  return useQuery<CarPublicListResponse>({
    queryKey: ["public", "sold-cars", page, pageSize, q ?? ""],
    queryFn: ({ signal }) =>
      apiGet(
        `/cars/archive/sold${publicCarQueryString({ page, pageSize, q: q || undefined })}`,
        carPublicListResponseSchema,
        signal
      )
  });
}

const foundersPublicSchema = z.array(founderPublicSchema);
const clientsPublicSchema = z.array(clientPublicSchema);
const reviewsPublicSchema = z.array(reviewPublicSchema);

/** Active founders for /about (teaser) and /our-founders. */
export function useFounders() {
  return useQuery<FounderPublic[]>({
    queryKey: ["public", "founders"],
    queryFn: ({ signal }) => apiGet("/founders", foundersPublicSchema, signal)
  });
}

/** Active clients for /clients. Inactive clients are never returned. */
export function useClients() {
  return useQuery<ClientPublic[]>({
    queryKey: ["public", "clients"],
    queryFn: ({ signal }) => apiGet("/clients", clientsPublicSchema, signal)
  });
}

/** Visible reviews for the Google reviews component (empty when hidden). */
export function useReviews() {
  return useQuery<ReviewPublic[]>({
    queryKey: ["public", "reviews"],
    queryFn: ({ signal }) => apiGet("/reviews", reviewsPublicSchema, signal)
  });
}

/** About + clients page text for /about and /clients. */
export function useAboutContent() {
  return useQuery<SiteContent>({
    queryKey: ["public", "about-content"],
    queryFn: ({ signal }) => apiGet("/about", siteContentSchema, signal)
  });
}

export function useBlogPost(slug: string | undefined) {
  return useQuery<PublicBlogPost>({
    queryKey: ["public", "blog", slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) => apiGet(`/content/blog/${slug}`, publicBlogPostSchema, signal)
  });
}
