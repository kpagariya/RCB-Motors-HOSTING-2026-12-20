import {
  adminCarListResponseSchema,
  carAdminDetailSchema,
  type AdminCarListResponse,
  type CarAdminDetail,
  type CarListQuery
} from "@rcbmotors/shared";
import { apiGet } from "../../lib/api";

export type AdminCarFilters = Omit<CarListQuery, "page" | "pageSize"> & {
  page: number;
  pageSize?: number;
};

export function adminCarQueryString(filters: AdminCarFilters): string {
  const params = new URLSearchParams();
  const entries: Array<[string, unknown]> = [
    ["q", filters.q],
    ["status", filters.status],
    ["make", filters.make],
    ["bodyType", filters.bodyType],
    ["fuelType", filters.fuelType],
    ["transmission", filters.transmission],
    ["featured", filters.featured],
    ["yearMin", filters.yearMin],
    ["yearMax", filters.yearMax],
    ["priceMin", filters.priceMin],
    ["priceMax", filters.priceMax],
    ["sort", filters.sort],
    ["order", filters.order],
    ["page", filters.page],
    ["pageSize", filters.pageSize]
  ];

  for (const [key, value] of entries) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  return params.toString();
}

export function fetchAdminCars(filters: AdminCarFilters): Promise<AdminCarListResponse> {
  return apiGet(`/admin/cars?${adminCarQueryString(filters)}`, adminCarListResponseSchema);
}

export function fetchAdminCar(id: string): Promise<CarAdminDetail> {
  return apiGet(`/admin/cars/${id}`, carAdminDetailSchema);
}
