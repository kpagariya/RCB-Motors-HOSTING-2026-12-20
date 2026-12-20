import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CarFront,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  CopyPlus,
  IndianRupee,
  Loader2,
  Pencil,
  Plus,
  Search,
  SearchX,
  Star,
  Trash2
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BODY_TYPES,
  BODY_TYPE_LABELS,
  CAR_STATUSES,
  CAR_STATUS_LABELS,
  FUEL_TYPES,
  FUEL_TYPE_LABELS,
  carAdminDetailSchema,
  successSchema,
  type AdminCarListItem,
  type CarStatus,
  type CarStatusChangeInput
} from "@rcbmotors/shared";
import { AdminEmptyState } from "../../components/admin/AdminEmptyState";
import { AdminRowMenu } from "../../components/admin/AdminRowMenu";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { buttonVariants } from "../../components/ui/button-variants";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../features/auth/useAuth";
import { fetchAdminCars, type AdminCarFilters } from "../../features/cars/carApi";
import { buildWhatsAppListing, parseWhatsAppListing } from "../../features/cars/whatsapp";
import { apiDelete, apiPost } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { formatDate, formatKms, formatPrice, indianDateTimeParts } from "../../lib/format";
import { cn } from "../../lib/utils";

const defaultFilters: AdminCarFilters = {
  q: "",
  sort: "createdAt",
  order: "desc",
  page: 1,
  pageSize: 20
};

const sortOptions = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "price:asc", label: "Price: low to high" },
  { value: "price:desc", label: "Price: high to low" },
  { value: "yearOfManufacture:desc", label: "Year: newest" },
  { value: "yearOfManufacture:asc", label: "Year: oldest" },
  { value: "kmsDriven:asc", label: "Kms: low to high" },
  { value: "kmsDriven:desc", label: "Kms: high to low" },
  { value: "featuredOrder:asc", label: "Featured order" }
] as const;

/** Dot colour matching the status chip tones (green / amber / muted red). */
function statusDotClass(status: CarStatus): string {
  if (status === "AVAILABLE") return "bg-emerald-500";
  if (status === "RESERVED") return "bg-amber-500";
  if (status === "SOLD") return "bg-red-500/70";
  if (status === "COMING_SOON") return "bg-gold";
  return "bg-muted";
}

function statusBadgeVariant(status: CarStatus) {
  if (status === "AVAILABLE") return "success" as const;
  if (status === "RESERVED") return "warning" as const;
  if (status === "SOLD") return "danger" as const;
  if (status === "COMING_SOON") return "gold" as const;
  return "muted" as const;
}

function statusOptionsFor(car: AdminCarListItem, isOwner: boolean): CarStatus[] {
  if (isOwner || car.status === "SOLD") return [...CAR_STATUSES];
  return CAR_STATUSES.filter((status) => status !== "SOLD");
}

function carThumb(car: AdminCarListItem): { src: string; alt: string } | null {
  const cover = car.images.find((image) => image.isCover) ?? car.images[0];
  if (!cover) return null;
  return { src: cover.thumbnailUrl, alt: cover.alt };
}

export function AdminInventory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOwner = user?.role === "OWNER";
  const canEdit = user?.role === "OWNER";

  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [filters, setFilters] = useState<AdminCarFilters>(defaultFilters);
  const [search, setSearch] = useState(urlQuery);

  // Top-bar search lands here as ?q=…; keep the field in sync when it changes.
  useEffect(() => {
    setSearch((current) => (current === urlQuery ? current : urlQuery));
  }, [urlQuery]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<(typeof CAR_STATUSES)[number]>("AVAILABLE");
  const [reserveCar, setReserveCar] = useState<AdminCarListItem | null>(null);
  const [soldCar, setSoldCar] = useState<AdminCarListItem | null>(null);
  const [priceCar, setPriceCar] = useState<AdminCarListItem | null>(null);
  const [deleteCar, setDeleteCar] = useState<AdminCarListItem | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) =>
        current.q === search.trim() && current.page === 1
          ? current
          : { ...current, q: search.trim(), page: 1 }
      );
    }, 320);
    return () => window.clearTimeout(timer);
  }, [search]);

  const carsQuery = useQuery({
    queryKey: ["admin", "cars", filters],
    queryFn: () => fetchAdminCars(filters),
    placeholderData: (previous) => previous,
    staleTime: 15_000
  });

  const refresh = () => {
    setSelected(new Set());
    void queryClient.invalidateQueries({ queryKey: ["admin", "cars"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ car, status }: { car: AdminCarListItem; status: CarStatus }) =>
      apiPost<ReturnType<typeof carAdminDetailSchema.parse>>(
        `/admin/cars/${car.id}/status`,
        { status } satisfies Pick<CarStatusChangeInput, "status">,
        carAdminDetailSchema
      ),
    onSuccess: (updated) => {
      toast.success(`${updated.stockId} is now ${CAR_STATUS_LABELS[updated.status]}`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not change the status."))
  });

  const featuredMutation = useMutation({
    mutationFn: ({
      car,
      isFeatured,
      featuredOrder
    }: {
      car: AdminCarListItem;
      isFeatured: boolean;
      featuredOrder?: number | null;
    }) =>
      apiPost(
        `/admin/cars/${car.id}/featured`,
        { isFeatured, featuredOrder },
        carAdminDetailSchema
      ),
    onSuccess: (updated) => {
      toast.success(
        updated.isFeatured
          ? `${updated.stockId} featured${updated.featuredOrder !== null ? ` at #${updated.featuredOrder}` : ""}`
          : `${updated.stockId} removed from featured`
      );
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not update featured status."))
  });

  const duplicateMutation = useMutation({
    mutationFn: (car: AdminCarListItem) =>
      apiPost(`/admin/cars/${car.id}/duplicate`, {}, carAdminDetailSchema),
    onSuccess: (created) => {
      toast.success(`Duplicated as ${created.stockId} (draft)`);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not duplicate the vehicle."))
  });

  const deleteMutation = useMutation({
    mutationFn: (car: AdminCarListItem) =>
      apiDelete(`/admin/cars/${car.id}`, successSchema),
    onSuccess: () => {
      toast.success("Vehicle deleted");
      setDeleteCar(null);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not delete the vehicle."))
  });

  const bulkMutation = useMutation({
    mutationFn: () =>
      apiPost(
        "/admin/cars/bulk-status",
        { ids: [...selected], status: bulkStatus },
        successSchema
      ),
    onSuccess: () => {
      toast.success(
        `${selected.size} vehicle${selected.size === 1 ? "" : "s"} moved to ${CAR_STATUS_LABELS[bulkStatus]}`
      );
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error, "Could not update those vehicles."))
  });

  const cars = carsQuery.data?.items ?? [];
  const total = carsQuery.data?.total ?? 0;
  const totalPages = carsQuery.data?.totalPages ?? 0;
  const page = carsQuery.data?.page ?? filters.page;
  const allSelected = cars.length > 0 && cars.every((car) => selected.has(car.id));

  const updateFilter = (patch: Partial<AdminCarFilters>) => {
    setFilters((current) => ({ ...current, ...patch, page: 1 }));
  };

  const changeStatus = (car: AdminCarListItem, status: CarStatus) => {
    if (status === car.status) return;
    if (status === "SOLD" && !isOwner) {
      toast.error("Only the showroom owner can record a sale.");
      return;
    }
    if (status === "RESERVED") {
      setReserveCar(car);
      return;
    }
    if (status === "SOLD") {
      setSoldCar(car);
      return;
    }
    statusMutation.mutate({ car, status });
  };

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyListing = async (car: AdminCarListItem) => {
    const text = buildWhatsAppListing(car);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("WhatsApp listing copied to the clipboard");
    } catch {
      toast.error("Could not access the clipboard. Check the browser permission.");
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Stock"
        title="Inventory"
        description="Search, price and publish vehicles. Open a car to edit its full specification, photos and history."
        actions={
          canEdit ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setQuickAddOpen(true)}>
                <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
                Quick add
              </Button>
              <Link to="/admin/inventory/new" className={buttonVariants({ size: "sm" })}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add car
              </Link>
            </>
          ) : null
        }
      />

      <div className="grid gap-3 rounded-2xl border border-line/10 bg-surface/45 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="relative sm:col-span-2 xl:col-span-2">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <Input
            type="search"
            aria-label="Search inventory"
            placeholder="Search stock ID, title, registration…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>

        <Select
          aria-label="Filter by status"
          value={filters.status ?? ""}
          onChange={(event) =>
            updateFilter({ status: (event.target.value || undefined) as CarStatus | undefined })
          }
        >
          <option value="">All statuses</option>
          {CAR_STATUSES.map((status) => (
            <option key={status} value={status}>
              {CAR_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by body type"
          value={filters.bodyType ?? ""}
          onChange={(event) =>
            updateFilter({
              bodyType: (event.target.value || undefined) as AdminCarFilters["bodyType"]
            })
          }
        >
          <option value="">All body types</option>
          {BODY_TYPES.map((body) => (
            <option key={body} value={body}>
              {BODY_TYPE_LABELS[body]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by fuel"
          value={filters.fuelType ?? ""}
          onChange={(event) =>
            updateFilter({
              fuelType: (event.target.value || undefined) as AdminCarFilters["fuelType"]
            })
          }
        >
          <option value="">All fuels</option>
          {FUEL_TYPES.map((fuel) => (
            <option key={fuel} value={fuel}>
              {FUEL_TYPE_LABELS[fuel]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Sort inventory"
          value={`${filters.sort}:${filters.order}`}
          onChange={(event) => {
            const [sort, order] = event.target.value.split(":");
            updateFilter({
              sort: sort as AdminCarFilters["sort"],
              order: order as AdminCarFilters["order"]
            });
          }}
        >
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {canEdit && selected.size > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <span className="font-semibold text-gold">{selected.size}</span> selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Bulk status"
              value={bulkStatus}
              onChange={(event) =>
                setBulkStatus(event.target.value as (typeof CAR_STATUSES)[number])
              }
              className="h-9 min-w-40"
            >
              <option value="AVAILABLE">Available</option>
              <option value="COMING_SOON">Coming soon</option>
              <option value="DRAFT">Draft</option>
            </Select>
            <Button
              size="sm"
              onClick={() => bulkMutation.mutate()}
              disabled={bulkMutation.isPending}
            >
              {bulkMutation.isPending ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : null}
              Apply to selected
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {carsQuery.isLoading
            ? "Loading inventory…"
            : `${total} vehicle${total === 1 ? "" : "s"} in stock`}
        </p>
        <button
          type="button"
          className="text-xs text-muted underline-offset-4 hover:text-gold hover:underline"
          onClick={() => {
            setSearch("");
            setSelected(new Set());
            setFilters(defaultFilters);
          }}
        >
          Clear filters
        </button>
      </div>

      {carsQuery.isLoading ? (
        <div className="space-y-3 rounded-2xl border border-line/10 bg-surface/50 p-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-14 w-20 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-52 max-w-full" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="hidden h-6 w-20 sm:block" />
            </div>
          ))}
        </div>
      ) : carsQuery.isError ? (
        <AdminEmptyState
          icon={AlertTriangle}
          title="Could not load inventory"
          description="The stock list is unavailable right now. Check your connection and try again."
        >
          <Button variant="secondary" onClick={() => void carsQuery.refetch()}>
            Try again
          </Button>
        </AdminEmptyState>
      ) : cars.length === 0 ? (
        <AdminEmptyState
          icon={filters.q || filters.status ? SearchX : CarFront}
          title={filters.q || filters.status ? "No cars match those filters" : "No cars in stock"}
          description={
            filters.q || filters.status
              ? "Try a different search or clear the filters to see the full inventory."
              : "Add the first vehicle, or paste a WhatsApp listing with Quick add."
          }
        >
          {canEdit ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={() => setQuickAddOpen(true)}>
                <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
                Quick add
              </Button>
              <Link to="/admin/inventory/new" className={buttonVariants()}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add car
              </Link>
            </div>
          ) : null}
        </AdminEmptyState>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-line/10 bg-surface/55 lg:block">
            <div data-nested-scroll className="max-h-[72vh] overflow-auto">
              <table className="w-full min-w-[1080px] text-left text-sm">
                <caption className="sr-only">Vehicle inventory</caption>
                <thead className="border-b border-line/10 text-[0.6rem] uppercase tracking-[0.14em] text-muted [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-surface-raised">
                  <tr>
                    {canEdit ? (
                      <th scope="col" className="w-10 px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select all cars on this page"
                          checked={allSelected}
                          onChange={() =>
                            setSelected(
                              allSelected ? new Set() : new Set(cars.map((car) => car.id))
                            )
                          }
                          className="h-4 w-4 accent-[rgb(var(--gold))]"
                        />
                      </th>
                    ) : null}
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Photo
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Stock
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Vehicle
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Year
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Price
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Kms
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Days
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Featured
                    </th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/10">
                  {cars.map((car) => {
                    const thumb = carThumb(car);
                    const price = formatPrice(car.price);
                    return (
                      <tr key={car.id} className="align-middle hover:bg-foreground/[0.025]">
                        {canEdit ? (
                          <td className="px-3 py-3.5">
                            <input
                              type="checkbox"
                              aria-label={`Select ${car.title}`}
                              checked={selected.has(car.id)}
                              onChange={() => toggleSelected(car.id)}
                              className="h-4 w-4 accent-[rgb(var(--gold))]"
                            />
                          </td>
                        ) : null}
                        <td className="px-3 py-3.5">
                          <div className="h-12 w-16 overflow-hidden rounded-lg border border-line/10 bg-surface-raised">
                            {thumb ? (
                              <img
                                src={thumb.src}
                                alt={thumb.alt}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="grid h-full w-full place-items-center text-muted">
                                <CarFront aria-hidden="true" className="h-5 w-5" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs font-medium text-muted">{car.stockId}</td>
                        <td className="max-w-[240px] px-3 py-3.5">
                          <Link
                            to={`/admin/inventory/${car.id}/edit`}
                            className="line-clamp-2 font-medium hover:text-gold"
                          >
                            {car.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted">
                            {BODY_TYPE_LABELS[car.bodyType]} · {FUEL_TYPE_LABELS[car.fuelType]} ·{" "}
                            {car.registrationCode}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 text-xs">{car.yearOfManufacture}</td>
                        <td className="px-3 py-3.5">
                          <p className="whitespace-nowrap font-medium">{price.headline}</p>
                          <p className="text-[0.68rem] text-muted">{price.full}</p>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-xs">
                          {formatKms(car.kmsDriven)}
                        </td>
                        <td className="px-3 py-3.5">
                          {canEdit ? (
                            <div className="flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className={cn("h-2 w-2 shrink-0 rounded-full", statusDotClass(car.status))}
                              />
                              <Select
                                aria-label={`Change status for ${car.title}`}
                                value={car.status}
                                onChange={(event) =>
                                  changeStatus(car, event.target.value as CarStatus)
                                }
                                className="h-8 min-w-[8.5rem] text-xs"
                              >
                                {statusOptionsFor(car, isOwner).map((status) => (
                                  <option key={status} value={status}>
                                    {CAR_STATUS_LABELS[status]}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          ) : (
                            <Badge variant={statusBadgeVariant(car.status)}>
                              {CAR_STATUS_LABELS[car.status]}
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-xs">
                          {isOwner ? (
                            car.daysInStock === undefined ? (
                              "—"
                            ) : (
                              <span title={`Purchased ${formatDate(car.createdAt)}`}>
                                {car.daysInStock} day{car.daysInStock === 1 ? "" : "s"}
                              </span>
                            )
                          ) : (
                            <span className="text-muted" title="Owner only">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <FeaturedControl
                            car={car}
                            canEdit={canEdit}
                            busy={featuredMutation.isPending}
                            onToggle={(isFeatured, featuredOrder) =>
                              featuredMutation.mutate({ car, isFeatured, featuredOrder })
                            }
                          />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center justify-end gap-0.5">
                            {canEdit ? (
                              <Link
                                to={`/admin/inventory/${car.id}/edit`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                                title="Edit vehicle"
                                aria-label={`Edit ${car.title}`}
                              >
                                <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                              </Link>
                            ) : null}
                            <AdminRowMenu
                              label={`More actions for ${car.title}`}
                              items={[
                                {
                                  label: "Copy WhatsApp listing",
                                  icon: Copy,
                                  onClick: () => void copyListing(car)
                                },
                                ...(canEdit
                                  ? [
                                      {
                                        label: "Change price",
                                        icon: IndianRupee,
                                        onClick: () => setPriceCar(car)
                                      },
                                      {
                                        label: "Duplicate vehicle",
                                        icon: CopyPlus,
                                        disabled: duplicateMutation.isPending,
                                        onClick: () => duplicateMutation.mutate(car)
                                      }
                                    ]
                                  : []),
                                ...(isOwner
                                  ? [
                                      {
                                        label: "Delete vehicle",
                                        icon: Trash2,
                                        danger: true,
                                        onClick: () => setDeleteCar(car)
                                      }
                                    ]
                                  : [])
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-3 lg:hidden">
            {cars.map((car) => {
              const thumb = carThumb(car);
              const price = formatPrice(car.price);
              return (
                <li key={car.id} className="rounded-2xl border border-line/10 bg-surface/55 p-3">
                  <div className="flex gap-3">
                    {canEdit ? (
                      <input
                        type="checkbox"
                        aria-label={`Select ${car.title}`}
                        checked={selected.has(car.id)}
                        onChange={() => toggleSelected(car.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--gold))]"
                      />
                    ) : null}
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-line/10 bg-surface-raised">
                      {thumb ? (
                        <img
                          src={thumb.src}
                          alt={thumb.alt}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-muted">
                          <CarFront aria-hidden="true" className="h-5 w-5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/admin/inventory/${car.id}/edit`}
                          className="line-clamp-2 text-sm font-medium hover:text-gold"
                        >
                          {car.title}
                        </Link>
                        <Badge variant={statusBadgeVariant(car.status)}>
                          {CAR_STATUS_LABELS[car.status]}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {car.stockId} · {car.yearOfManufacture} · {formatKms(car.kmsDriven)}
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {price.headline}{" "}
                        <span className="text-[0.68rem] font-normal text-muted">{price.full}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/10 pt-3">
                    {canEdit ? (
                      <Select
                        aria-label={`Change status for ${car.title}`}
                        value={car.status}
                        onChange={(event) => changeStatus(car, event.target.value as CarStatus)}
                        className="h-8 min-w-[8.5rem] text-xs"
                      >
                        {statusOptionsFor(car, isOwner).map((status) => (
                          <option key={status} value={status}>
                            {CAR_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </Select>
                    ) : null}
                    <FeaturedControl
                      car={car}
                      canEdit={canEdit}
                      busy={featuredMutation.isPending}
                      onToggle={(isFeatured, featuredOrder) =>
                        featuredMutation.mutate({ car, isFeatured, featuredOrder })
                      }
                    />
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Copy WhatsApp listing for ${car.title}`}
                        onClick={() => void copyListing(car)}
                      >
                        <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                      </Button>
                      {canEdit ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Change price for ${car.title}`}
                            onClick={() => setPriceCar(car)}
                          >
                            <IndianRupee aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Duplicate ${car.title}`}
                            disabled={duplicateMutation.isPending}
                            onClick={() => duplicateMutation.mutate(car)}
                          >
                            <CopyPlus aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : null}
                      {isOwner ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 dark:text-red-400"
                          aria-label={`Delete ${car.title}`}
                          onClick={() => setDeleteCar(car)}
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Page {page} of {Math.max(totalPages, 1)}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || carsQuery.isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages || carsQuery.isFetching}
                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
              >
                Next
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}

      <ReserveDialog
        car={reserveCar}
        onClose={() => setReserveCar(null)}
        onSaved={() => {
          setReserveCar(null);
          refresh();
        }}
      />
      <SoldDialog
        car={soldCar}
        onClose={() => setSoldCar(null)}
        onSaved={() => {
          setSoldCar(null);
          refresh();
        }}
      />
      <PriceDialog
        car={priceCar}
        onClose={() => setPriceCar(null)}
        onSaved={() => {
          setPriceCar(null);
          refresh();
        }}
      />
      <QuickAddDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        onParsed={(payload) => {
          sessionStorage.setItem("rcb:quick-add", JSON.stringify(payload));
          setQuickAddOpen(false);
          navigate("/admin/inventory/new?quickAdd=1");
        }}
      />

      <Modal
        open={Boolean(deleteCar)}
        onOpenChange={(open) => {
          if (!open) setDeleteCar(null);
        }}
        title="Delete this vehicle?"
        description={
          deleteCar
            ? `${deleteCar.stockId} · ${deleteCar.title} and all of its history will be permanently removed.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteCar(null)} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteMutation.isPending}
              onClick={() => deleteCar && deleteMutation.mutate(deleteCar)}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete vehicle"
              )}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          Only the owner can delete a vehicle. Photos are removed from storage when no other listing
          uses them.
        </p>
      </Modal>
    </div>
  );
}

function FeaturedControl({
  car,
  canEdit,
  busy,
  onToggle
}: {
  car: AdminCarListItem;
  canEdit: boolean;
  busy: boolean;
  onToggle: (isFeatured: boolean, featuredOrder?: number | null) => void;
}) {
  const [order, setOrder] = useState(car.featuredOrder?.toString() ?? "");

  useEffect(() => {
    setOrder(car.featuredOrder?.toString() ?? "");
  }, [car.featuredOrder]);

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={car.isFeatured}
        aria-label={car.isFeatured ? `Unfeature ${car.title}` : `Feature ${car.title}`}
        title={car.isFeatured ? "Remove from featured" : "Mark as featured"}
        disabled={!canEdit || busy}
        onClick={() => onToggle(!car.isFeatured)}
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
          car.isFeatured
            ? "text-gold hover:bg-gold/10"
            : "text-muted hover:bg-foreground/[0.06] hover:text-foreground",
          !canEdit && "opacity-50"
        )}
      >
        <Star
          aria-hidden="true"
          className={cn("h-4 w-4", car.isFeatured && "fill-current")}
        />
      </button>
      {car.isFeatured && canEdit ? (
        <input
          type="number"
          min={0}
          max={999}
          value={order}
          aria-label={`Featured order for ${car.title}`}
          title="Featured order"
          onChange={(event) => setOrder(event.target.value)}
          onBlur={() => {
            const next = order.trim() === "" ? null : Number(order);
            if (next !== null && (!Number.isFinite(next) || next < 0)) {
              setOrder(car.featuredOrder?.toString() ?? "");
              return;
            }
            if (next !== car.featuredOrder) onToggle(true, next);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className="h-7 w-12 rounded-md border border-line/15 bg-surface-raised/70 px-1.5 text-center text-xs focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
        />
      ) : car.isFeatured ? (
        <span className="text-[0.68rem] text-muted">#{car.featuredOrder ?? "—"}</span>
      ) : null}
    </div>
  );
}

// Form inputs show the instant in Indian Standard Time wall-clock.
function toLocalDateTime(date: Date): string {
  const parts = indianDateTimeParts(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function toDateInput(date: Date): string {
  const parts = indianDateTimeParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function ReserveDialog({
  car,
  onClose,
  onSaved
}: {
  car: AdminCarListItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [tokenAmount, setTokenAmount] = useState("100000");
  const [reservedUntil, setReservedUntil] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!car) return;
    setTokenAmount("100000");
    const next = new Date();
    next.setDate(next.getDate() + 7);
    next.setHours(18, 0, 0, 0);
    setReservedUntil(toLocalDateTime(next));
    setNote("");
    setError(null);
  }, [car]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!car) return;
    const amount = Number(tokenAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid token amount.");
      return;
    }
    if (!reservedUntil) {
      setError("Choose when the reservation ends.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await apiPost(
        `/admin/cars/${car.id}/reserve`,
        {
          tokenAmount: Math.round(amount),
          // The input holds Indian Standard Time wall-clock; pin the offset.
          reservedUntil: new Date(`${reservedUntil}:00+05:30`).toISOString(),
          ...(note.trim() ? { note: note.trim() } : {})
        },
        carAdminDetailSchema
      );
      toast.success(`${car.stockId} reserved`);
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Could not reserve this vehicle."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(car)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={car ? `Reserve ${car.stockId}` : "Reserve vehicle"}
      description={
        car
          ? `${car.title}. The car is marked reserved until the date below; the scheduler releases it automatically when it passes.`
          : undefined
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Token amount (₹)"
          type="number"
          min={0}
          step={1000}
          value={tokenAmount}
          onChange={(event) => setTokenAmount(event.target.value)}
          required
        />
        <Input
          label="Reserved until"
          type="datetime-local"
          value={reservedUntil}
          onChange={(event) => setReservedUntil(event.target.value)}
          required
        />
        <Input
          label="Internal note (optional)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={300}
        />
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Reserving…
              </>
            ) : (
              "Reserve vehicle"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function SoldDialog({
  car,
  onClose,
  onSaved
}: {
  car: AdminCarListItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [soldPrice, setSoldPrice] = useState("");
  const [soldDate, setSoldDate] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!car) return;
    setSoldPrice(String(car.price));
    setSoldDate(toDateInput(new Date()));
    setBuyerName("");
    setBuyerPhone("");
    setNote("");
    setError(null);
  }, [car]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!car) return;
    const price = Number(soldPrice);
    if (!Number.isFinite(price) || price < 0) {
      setError("Enter the sold price.");
      return;
    }
    if (!buyerName.trim()) {
      setError("Enter the buyer's name.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await apiPost(
        `/admin/cars/${car.id}/sold`,
        {
          soldPrice: Math.round(price),
          soldDate: new Date(`${soldDate}T00:00:00`).toISOString(),
          buyerName: buyerName.trim(),
          ...(buyerPhone.trim() ? { buyerPhone: buyerPhone.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {})
        },
        carAdminDetailSchema
      );
      toast.success(`${car.stockId} marked sold`);
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Could not mark this vehicle sold."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(car)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={car ? `Mark ${car.stockId} sold` : "Mark sold"}
      description={car?.title}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Sold price (₹)"
            type="number"
            min={0}
            value={soldPrice}
            onChange={(event) => setSoldPrice(event.target.value)}
            required
          />
          <Input
            label="Sold date"
            type="date"
            value={soldDate}
            onChange={(event) => setSoldDate(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Buyer name"
            value={buyerName}
            onChange={(event) => setBuyerName(event.target.value)}
            required
          />
          <Input
            label="Buyer phone (optional)"
            value={buyerPhone}
            onChange={(event) => setBuyerPhone(event.target.value)}
            autoComplete="tel"
          />
        </div>
        <Input
          label="Internal note (optional)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={300}
        />
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Mark sold"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PriceDialog({
  car,
  onClose,
  onSaved
}: {
  car: AdminCarListItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!car) return;
    setPrice(String(car.price));
    setNote("");
    setError(null);
  }, [car]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!car) return;
    const next = Number(price);
    if (!Number.isFinite(next) || next < 0) {
      setError("Enter a valid price.");
      return;
    }
    if (next === car.price) {
      setError("The new price matches the current price.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await apiPost(
        `/admin/cars/${car.id}/price`,
        { price: Math.round(next), ...(note.trim() ? { note: note.trim() } : {}) },
        carAdminDetailSchema
      );
      toast.success("Price updated and recorded in history");
      onSaved();
    } catch (err) {
      setError(errorMessage(err, "Could not change the price."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(car)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={car ? `Change price · ${car.stockId}` : "Change price"}
      description={car ? `${car.title}. The previous price stays in the vehicle's price history.` : undefined}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="New price (₹)"
          type="number"
          min={0}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          hint={
            Number.isFinite(Number(price))
              ? formatPrice(Number(price)).headline
              : "Enter the full rupee amount"
          }
          required
        />
        <Input
          label="Reason (optional)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={200}
          placeholder="Market review, festival offer…"
        />
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save price"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function QuickAddDialog({
  open,
  onOpenChange,
  onParsed
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onParsed: (payload: ReturnType<typeof parseWhatsAppListing>) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setText("");
      setError(null);
    }
  }, [open]);

  const parse = () => {
    if (text.trim().length < 10) {
      setError("Paste the full WhatsApp listing first.");
      return;
    }
    const parsed = parseWhatsAppListing(text);
    const recognised = Object.entries(parsed).filter(
      ([key, value]) =>
        !["description", "recognised", "unrecognised"].includes(key) &&
        value !== undefined &&
        value !== null &&
        value !== ""
    );
    if (recognised.length === 0) {
      setError("No fields could be recognised. Check the listing format and try again.");
      return;
    }
    toast.success(
      `Found ${recognised.length} field${recognised.length === 1 ? "" : "s"}. Review before saving.`
    );
    onParsed(parsed);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Quick add from WhatsApp"
      description="Paste a listing. The parser is rule-based and fills only what it recognises; unrecognised lines are kept in the description for you to correct."
    >
      <div className="space-y-4">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={12}
          aria-label="WhatsApp listing text"
          placeholder={"2024 BMW X3 20d M Sport\nPrice: ₹61.75 Lakh\nKms: 12,400 km\nFuel: Diesel\n…"}
          className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted/60 focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
        />
        <div className="flex flex-wrap items-start gap-3 text-xs text-muted">
          <CalendarClock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <p>
            Recognises labelled lines (Make, Variant, Price, Owner, Year, Fuel, Registration, Kms,
            Insurance, Service package, Body type, Transmission, Colour, BS norm) plus common
            standalone lines.
          </p>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={parse}>
            <ClipboardPaste aria-hidden="true" className="h-4 w-4" />
            Parse and review
          </Button>
        </div>
      </div>
    </Modal>
  );
}
