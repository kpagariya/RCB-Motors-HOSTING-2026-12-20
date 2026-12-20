import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  IndianRupee,
  Loader2,
  Plus,
  Save,
  Trash2,
  X
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BODY_TYPES,
  BODY_TYPE_LABELS,
  CAR_STATUSES,
  CAR_STATUS_LABELS,
  FUEL_TYPES,
  FUEL_TYPE_LABELS,
  INSURANCE_TYPES,
  INSURANCE_TYPE_LABELS,
  TRANSMISSIONS,
  TRANSMISSION_LABELS,
  carAdminDetailSchema,
  carCreateSchema,
  carUpdateSchema,
  type CarAdminDetail
} from "@rcbmotors/shared";
import { AdminEmptyState } from "../../components/admin/AdminEmptyState";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../features/auth/useAuth";
import { CarImageManager } from "../../features/cars/CarImageManager";
import { fetchAdminCar } from "../../features/cars/carApi";
import type { ParsedCarListing } from "../../features/cars/whatsapp";
import { useShowrooms } from "../../features/showrooms/useShowrooms";
import { apiPatch, apiPost } from "../../lib/api";
import { errorMessage, fieldErrorsFrom } from "../../lib/errors";
import { formatDate, formatPrice, formatRupees, indianDateTimeParts } from "../../lib/format";
import { cn } from "../../lib/utils";

const INSPECTION_DEFAULTS = [
  "Engine & drivetrain",
  "Transmission & clutch",
  "Suspension & steering",
  "Brakes & tyres",
  "Electricals & electronics",
  "Air conditioning",
  "Interior condition",
  "Exterior paint & panels",
  "Chassis & underbody",
  "Service history & odometer",
  "Documents & RC",
  "Road test"
] as const;

interface CarFormValues {
  make: string;
  model: string;
  variant: string;
  yearOfManufacture: string;
  yearOfRegistration: string;
  ownerCount: string;
  fuelType: string;
  bsNorm: string;
  transmission: string;
  bodyType: string;
  colour: string;
  kmsDriven: string;
  registrationCode: string;
  insuranceType: string;
  insuranceValidTill: string;
  servicePackage: string;
  servicePackageValidTill: string;
  warrantyText: string;
  engineCc: string;
  powerBhp: string;
  seats: string;
  price: string;
  description: string;
  status: string;
  featuredOrder: string;
  showroomId: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  purchaseDate: string;
  purchasePrice: string;
  floorPrice: string;
  soldPrice: string;
  soldDate: string;
  buyerName: string;
  buyerPhone: string;
  reservedUntil: string;
  tokenAmount: string;
}

interface InspectionRow {
  key: string;
  name: string;
  result: "PASS" | "FAIL";
  note: string;
}

interface ExpenseRow {
  key: string;
  label: string;
  amount: string;
  date: string;
}

interface SpecRow {
  key: string;
  label: string;
  value: string;
}

function toDateInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = indianDateTimeParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function toIsoFromDate(value: string): string | null {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

function todayInput(): string {
  return toDateInput(new Date().toISOString());
}

function oneYearFromNowInput(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return toDateInput(date.toISOString());
}

/** Snapshot of the non-RHF form state, used for unsaved-changes detection. */
function localFormSnapshot(parts: {
  features: string[];
  documents: string[];
  customSpecs: SpecRow[];
  inspections: InspectionRow[];
  expenses: ExpenseRow[];
  isFeatured: boolean;
  assurance: Record<string, boolean>;
}): string {
  return JSON.stringify({
    features: parts.features,
    documents: parts.documents,
    customSpecs: parts.customSpecs.map(({ label, value }) => ({ label, value })),
    inspections: parts.inspections.map(({ name, result, note }) => ({ name, result, note })),
    expenses: parts.expenses.map(({ label, amount, date }) => ({ label, amount, date })),
    isFeatured: parts.isFeatured,
    assurance: parts.assurance
  });
}

function rowKey(): string {
  return crypto.randomUUID();
}

function defaultInspections(): InspectionRow[] {
  return INSPECTION_DEFAULTS.map((name) => ({
    key: rowKey(),
    name,
    result: "PASS",
    note: ""
  }));
}

function baseDefaults(quickAdd: ParsedCarListing | null): CarFormValues {
  const now = new Date();
  const year = indianDateTimeParts(now).year;
  return {
    make: quickAdd?.make ?? "",
    model: quickAdd?.model ?? "",
    variant: quickAdd?.variant ?? "",
    yearOfManufacture: String(quickAdd?.yearOfManufacture ?? year),
    yearOfRegistration: String(quickAdd?.yearOfRegistration ?? quickAdd?.yearOfManufacture ?? year),
    ownerCount: String(quickAdd?.ownerCount ?? 1),
    fuelType: quickAdd?.fuelType ?? "PETROL",
    bsNorm: quickAdd?.bsNorm ?? "BS6",
    transmission: quickAdd?.transmission ?? "AUTOMATIC",
    bodyType: quickAdd?.bodyType ?? "SUV",
    colour: quickAdd?.colour ?? "",
    kmsDriven: quickAdd?.kmsDriven !== undefined ? String(quickAdd.kmsDriven) : "",
    registrationCode: quickAdd?.registrationCode ?? "",
    insuranceType: quickAdd?.insuranceType ?? "COMPREHENSIVE",
    insuranceValidTill: quickAdd?.insuranceValidTill ?? oneYearFromNowInput(),
    servicePackage: quickAdd?.servicePackage ?? "",
    servicePackageValidTill: quickAdd?.servicePackageValidTill ?? "",
    warrantyText: "",
    engineCc: quickAdd?.engineCc !== undefined ? String(quickAdd.engineCc) : "",
    powerBhp: quickAdd?.powerBhp !== undefined ? String(quickAdd.powerBhp) : "",
    seats: quickAdd?.seats !== undefined ? String(quickAdd.seats) : "5",
    price: quickAdd?.price !== undefined ? String(quickAdd.price) : "",
    description: quickAdd?.description ?? "",
    status: "DRAFT",
    featuredOrder: "",
    showroomId: "",
    seoTitle: "",
    seoDescription: "",
    ogImage: "",
    purchaseDate: "",
    purchasePrice: "",
    floorPrice: "",
    soldPrice: "",
    soldDate: "",
    buyerName: "",
    buyerPhone: "",
    reservedUntil: "",
    tokenAmount: ""
  };
}

function valuesFromCar(car: CarAdminDetail): CarFormValues {
  return {
    make: car.make,
    model: car.model,
    variant: car.variant,
    yearOfManufacture: String(car.yearOfManufacture),
    yearOfRegistration: String(car.yearOfRegistration),
    ownerCount: String(car.ownerCount),
    fuelType: car.fuelType,
    bsNorm: car.bsNorm,
    transmission: car.transmission,
    bodyType: car.bodyType,
    colour: car.colour,
    kmsDriven: String(car.kmsDriven),
    registrationCode: car.registrationCode,
    insuranceType: car.insuranceType,
    insuranceValidTill: toDateInput(car.insuranceValidTill),
    servicePackage: car.servicePackage ?? "",
    servicePackageValidTill: toDateInput(car.servicePackageValidTill),
    warrantyText: car.warrantyText ?? "",
    engineCc: String(car.engineCc),
    powerBhp: String(car.powerBhp),
    seats: String(car.seats),
    price: String(car.price),
    description: car.description,
    status: car.status,
    featuredOrder: car.featuredOrder !== null ? String(car.featuredOrder) : "",
    showroomId: car.showroomId,
    seoTitle: car.seoTitle,
    seoDescription: car.seoDescription,
    ogImage: car.ogImage ?? "",
    purchaseDate: toDateInput(car.purchaseDate),
    purchasePrice: car.purchasePrice !== undefined && car.purchasePrice !== null ? String(car.purchasePrice) : "",
    floorPrice: car.floorPrice !== undefined && car.floorPrice !== null ? String(car.floorPrice) : "",
    soldPrice: car.soldPrice !== undefined && car.soldPrice !== null ? String(car.soldPrice) : "",
    soldDate: toDateInput(car.soldDate),
    buyerName: car.buyerName ?? "",
    buyerPhone: car.buyerPhone ?? "",
    reservedUntil: toDateInput(car.reservedUntil),
    tokenAmount: car.tokenAmount !== undefined && car.tokenAmount !== null ? String(car.tokenAmount) : ""
  };
}

function readQuickAdd(): ParsedCarListing | null {
  try {
    const raw = sessionStorage.getItem("rcb:quick-add");
    if (!raw) return null;
    sessionStorage.removeItem("rcb:quick-add");
    return JSON.parse(raw) as ParsedCarListing;
  } catch {
    return null;
  }
}

export function AdminCarForm({ mode }: { mode: "create" | "edit" }) {
  const params = useParams<{ id: string }>();
  const carId = mode === "edit" ? params.id : undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isOwner = user?.role === "OWNER";
  const showroomsQuery = useShowrooms();

  const [quickAdd] = useState<ParsedCarListing | null>(() =>
    mode === "create" ? readQuickAdd() : null
  );
  const [features, setFeatures] = useState<string[]>([]);
  const [documents, setDocuments] = useState<string[]>([]);
  const [customSpecs, setCustomSpecs] = useState<SpecRow[]>([]);
  const [inspections, setInspections] = useState<InspectionRow[]>(defaultInspections);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [assurance, setAssurance] = useState({
    nonAccidental: false,
    nonFlooded: false,
    genuineKms: false,
    serviceHistory: false,
    cleanPaperwork: false
  });
  const [saving, setSaving] = useState<"save" | "draft" | "publish" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const initialisedFor = useRef<string | null>(null);

  const carQuery = useQuery({
    queryKey: ["admin", "car", carId],
    queryFn: () => fetchAdminCar(carId as string),
    enabled: mode === "edit" && Boolean(carId)
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    getValues,
    formState: { errors, isDirty }
  } = useForm<CarFormValues>({
    defaultValues: baseDefaults(quickAdd)
  });

  const watchStatus = watch("status");
  const watchPurchaseDate = watch("purchaseDate");
  const watchSoldDate = watch("soldDate");
  const watchPurchasePrice = watch("purchasePrice");
  const watchSoldPrice = watch("soldPrice");
  const watchShowroomId = watch("showroomId");

  const expensesTotal = expenses.reduce((sum, expense) => {
    const amount = Number(expense.amount);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);

  const purchasePriceValue = Number(watchPurchasePrice);
  const soldPriceValue = Number(watchSoldPrice);
  const profit =
    watchSoldPrice.trim() !== "" &&
    watchPurchasePrice.trim() !== "" &&
    Number.isFinite(soldPriceValue) &&
    Number.isFinite(purchasePriceValue)
      ? soldPriceValue - purchasePriceValue - expensesTotal
      : null;

  const daysInStock = (() => {
    if (!watchPurchaseDate) return null;
    const start = new Date(`${watchPurchaseDate}T00:00:00`);
    const end = watchSoldDate ? new Date(`${watchSoldDate}T00:00:00`) : new Date();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 86_400_000));
  })();

  useEffect(() => {
    const showrooms = showroomsQuery.data ?? [];
    if (!watchShowroomId && showrooms[0]) {
      // Defaulting the showroom is not a user edit, so it must not mark the form dirty.
      setValue("showroomId", showrooms[0].id, { shouldDirty: false });
    }
  }, [showroomsQuery.data, watchShowroomId, setValue]);

  const localSnapshotRef = useRef<string>("");

  // Baseline for the create form (the edit form sets its baseline in hydrate()).
  useEffect(() => {
    if (mode === "create" && !localSnapshotRef.current) {
      localSnapshotRef.current = localFormSnapshot({
        features: [],
        documents: [],
        customSpecs: [],
        inspections: defaultInspections(),
        expenses: [],
        isFeatured: false,
        assurance: {
          nonAccidental: false,
          nonFlooded: false,
          genuineKms: false,
          serviceHistory: false,
          cleanPaperwork: false
        }
      });
    }
  }, [mode]);

  const localDirty =
    localSnapshotRef.current !== "" &&
    localFormSnapshot({
      features,
      documents,
      customSpecs,
      inspections,
      expenses,
      isFeatured,
      assurance
    }) !== localSnapshotRef.current;
  const isDirtyForm = isDirty || localDirty;

  useEffect(() => {
    if (!isDirtyForm) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirtyForm]);

  const hydrate = useCallback((car: CarAdminDetail) => {
    reset(valuesFromCar(car));
    const specRows: SpecRow[] = Object.entries(car.customSpecs ?? {}).map(([label, value]) => ({
      key: rowKey(),
      label,
      value: String(value)
    }));
    const inspectionRows: InspectionRow[] =
      car.inspectionItems.length > 0
        ? car.inspectionItems.map((item) => ({
            key: item.id,
            name: item.name,
            result: item.result,
            note: item.note ?? ""
          }))
        : defaultInspections();
    const expenseRows: ExpenseRow[] = (car.expenses ?? []).map((expense) => ({
      key: expense.id,
      label: expense.label,
      amount: String(expense.amount),
      date: toDateInput(expense.date)
    }));
    const assuranceValues = {
      nonAccidental: car.nonAccidental ?? false,
      nonFlooded: car.nonFlooded ?? false,
      genuineKms: car.genuineKms ?? false,
      serviceHistory: car.serviceHistory ?? false,
      cleanPaperwork: car.cleanPaperwork ?? false
    };
    setFeatures(car.features);
    setDocuments(car.documents);
    setCustomSpecs(specRows);
    setInspections(inspectionRows);
    setExpenses(expenseRows);
    setIsFeatured(car.isFeatured);
    setAssurance(assuranceValues);
    localSnapshotRef.current = localFormSnapshot({
      features: car.features,
      documents: car.documents,
      customSpecs: specRows,
      inspections: inspectionRows,
      expenses: expenseRows,
      isFeatured: car.isFeatured,
      assurance: assuranceValues
    });
    initialisedFor.current = car.id;
    setFormError(null);
  }, [reset]);

  useEffect(() => {
    if (carQuery.data && initialisedFor.current !== carQuery.data.id) {
      hydrate(carQuery.data);
    }
  }, [carQuery.data, hydrate]);

  const fieldError = (name: keyof CarFormValues): string | undefined =>
    errors[name]?.message as string | undefined;

  const buildPayload = (values: CarFormValues, statusOverride?: string) => {
    const specs: Record<string, string> = {};
    for (const row of customSpecs) {
      const label = row.label.trim();
      const value = row.value.trim();
      if (label && value) specs[label] = value;
    }

    const payload: Record<string, unknown> = {
      make: values.make.trim(),
      model: values.model.trim(),
      variant: values.variant.trim(),
      yearOfManufacture: Number(values.yearOfManufacture),
      yearOfRegistration: Number(values.yearOfRegistration),
      ownerCount: Number(values.ownerCount),
      fuelType: values.fuelType,
      bsNorm: values.bsNorm.trim(),
      transmission: values.transmission,
      bodyType: values.bodyType,
      colour: values.colour.trim(),
      kmsDriven: Number(values.kmsDriven),
      registrationCode: values.registrationCode.trim(),
      insuranceType: values.insuranceType,
      insuranceValidTill: toIsoFromDate(values.insuranceValidTill),
      servicePackage: values.servicePackage.trim() || null,
      servicePackageValidTill: toIsoFromDate(values.servicePackageValidTill),
      warrantyText: values.warrantyText.trim() || null,
      engineCc: Number(values.engineCc),
      powerBhp: Number(values.powerBhp),
      seats: Number(values.seats),
      price: Number(values.price),
      nonAccidental: assurance.nonAccidental,
      nonFlooded: assurance.nonFlooded,
      genuineKms: assurance.genuineKms,
      serviceHistory: assurance.serviceHistory,
      cleanPaperwork: assurance.cleanPaperwork,
      features,
      customSpecs: Object.keys(specs).length > 0 ? specs : null,
      description: values.description.trim(),
      documents,
      status: statusOverride ?? values.status,
      isFeatured,
      featuredOrder:
        values.featuredOrder.trim() === "" ? null : Number(values.featuredOrder),
      showroomId: values.showroomId,
      seoTitle: values.seoTitle.trim() || undefined,
      seoDescription: values.seoDescription.trim() || undefined,
      ogImage: values.ogImage.trim() || null,
      inspectionItems: inspections
        .filter((item) => item.name.trim())
        .map((item, index) => ({
          name: item.name.trim(),
          result: item.result,
          note: item.note.trim() || null,
          order: index
        })),
      reservedUntil: toIsoFromDate(values.reservedUntil)
    };

    if (isOwner) {
      payload.purchaseDate = toIsoFromDate(values.purchaseDate);
      payload.purchasePrice =
        values.purchasePrice.trim() === "" ? null : Number(values.purchasePrice);
      payload.floorPrice =
        values.floorPrice.trim() === "" ? null : Number(values.floorPrice);
      payload.soldPrice =
        values.soldPrice.trim() === "" ? null : Number(values.soldPrice);
      payload.soldDate = toIsoFromDate(values.soldDate);
      payload.buyerName = values.buyerName.trim() || null;
      payload.buyerPhone = values.buyerPhone.trim() || null;
      payload.tokenAmount =
        values.tokenAmount.trim() === "" ? null : Number(values.tokenAmount);
      payload.expenses = expenses
        .filter((expense) => expense.label.trim())
        .map((expense) => ({
          label: expense.label.trim(),
          amount: Number(expense.amount),
          date: toIsoFromDate(expense.date)
        }));
    }

    return payload;
  };

  const applyValidationErrors = (issues: Record<string, string[] | undefined>) => {
    const knownFields = getValues();
    let firstMessage: string | undefined;
    for (const [field, messages] of Object.entries(issues)) {
      const message = messages?.[0];
      if (!message) continue;
      firstMessage ??= message;
      if (Object.prototype.hasOwnProperty.call(knownFields, field)) {
        setError(field as keyof CarFormValues, { message });
      }
    }
    toast.error(firstMessage ?? "Check the highlighted fields.");
  };

  const save = async (values: CarFormValues, statusOverride?: string) => {
    setFormError(null);
    const payload = buildPayload(values, statusOverride);

    if (payload.status === "SOLD" && isOwner) {
      if (payload.soldPrice === null || payload.soldPrice === undefined) {
        setError("soldPrice", { message: "Enter the sold price" });
        setError("buyerName", { message: "Enter the buyer's name" });
        toast.error("Add the sale price and buyer before marking this car sold.");
        return;
      }
      if (!payload.buyerName) {
        setError("buyerName", { message: "Enter the buyer's name" });
        toast.error("Add the buyer's name before marking this car sold.");
        return;
      }
    }

    const schema = mode === "create" ? carCreateSchema : carUpdateSchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      applyValidationErrors(parsed.error.flatten().fieldErrors);
      return;
    }

    setSaving(
      statusOverride === "DRAFT" ? "draft" : statusOverride === "AVAILABLE" ? "publish" : "save"
    );
    try {
      if (mode === "create") {
        const created = await apiPost("/admin/cars", parsed.data, carAdminDetailSchema);
        queryClient.setQueryData(["admin", "car", created.id], created);
        void queryClient.invalidateQueries({ queryKey: ["public"] });
        toast.success(`${created.stockId} created. Add photos and publish when ready.`);
        navigate(`/admin/inventory/${created.id}/edit`, { replace: true });
      } else if (carId) {
        const updated = await apiPatch(
          `/admin/cars/${carId}`,
          parsed.data,
          carAdminDetailSchema
        );
        queryClient.setQueryData(["admin", "car", updated.id], updated);
        hydrate(updated);
        void queryClient.invalidateQueries({ queryKey: ["admin", "cars"] });
        void queryClient.invalidateQueries({ queryKey: ["public"] });
        toast.success("Vehicle saved");
      }
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (Object.keys(fieldErrors).length > 0) {
        applyValidationErrors(
          Object.fromEntries(Object.entries(fieldErrors).map(([key, value]) => [key, [value]]))
        );
      }
      setFormError(errorMessage(error, "Could not save this vehicle."));
    } finally {
      setSaving(null);
    }
  };

  const submitForm = handleSubmit((values) => save(values));
  const submitDraft = handleSubmit((values) => save(values, "DRAFT"));
  const submitPublish = handleSubmit((values) => save(values, "AVAILABLE"));

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitForm();
  };

  const onImagesUpdated = (updated: CarAdminDetail) => {
    queryClient.setQueryData(["admin", "car", updated.id], updated);
    void queryClient.invalidateQueries({ queryKey: ["admin", "cars"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const statusOptions = CAR_STATUSES.filter((status) => {
    if (isOwner) return true;
    if (status === "SOLD" || status === "RESERVED") {
      return carQuery.data?.status === status;
    }
    return true;
  });

  if (mode === "edit" && carQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (mode === "edit" && (carQuery.isError || !carQuery.data)) {
    return (
      <AdminEmptyState
        icon={AlertTriangle}
        title="Could not load this vehicle"
        description="The record may have been deleted or the connection is unavailable."
      >
        <Link to="/admin/inventory" className="text-sm text-gold underline-offset-4 hover:underline">
          Back to inventory
        </Link>
      </AdminEmptyState>
    );
  }

  return (
    <form onSubmit={onFormSubmit} noValidate className="space-y-6 pb-24">
      <AdminPageHeader
        eyebrow={mode === "create" ? "New stock" : carQuery.data?.stockId ?? "Edit stock"}
        title={mode === "create" ? "Add a vehicle" : "Edit vehicle"}
        description={
          mode === "create"
            ? "Capture the full specification now. The car is saved as a draft until you publish it."
            : carQuery.data?.title
        }
        actions={
          <Link
            to="/admin/inventory"
            className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-gold"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Inventory
          </Link>
        }
      />

      {quickAdd ? (
        <div className="flex items-start gap-3 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm">
          <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <p>
            Quick add filled {quickAdd.recognised.length} recognised line
            {quickAdd.recognised.length === 1 ? "" : "s"}. Unrecognised lines are in the
            description. Review every field before saving.
          </p>
        </div>
      ) : null}

      <FormSection
        title="Basic"
        description="Identity, model year, headline price and body style."
      >
        <Input label="Make" {...register("make")} error={fieldError("make")} required />
        <Input label="Model" {...register("model")} error={fieldError("model")} required />
        <Input label="Variant" {...register("variant")} error={fieldError("variant")} required />
        <Input
          label="Year of manufacture"
          type="number"
          min={1950}
          max={2100}
          {...register("yearOfManufacture")}
          error={fieldError("yearOfManufacture")}
          required
        />
        <Input
          label="Year of registration"
          type="number"
          min={1950}
          max={2100}
          {...register("yearOfRegistration")}
          error={fieldError("yearOfRegistration")}
          required
        />
        <Select label="Body type" {...register("bodyType")} error={fieldError("bodyType")}>
          {BODY_TYPES.map((body) => (
            <option key={body} value={body}>
              {BODY_TYPE_LABELS[body]}
            </option>
          ))}
        </Select>
        <Input
          label="Price (₹)"
          type="number"
          min={0}
          {...register("price")}
          error={fieldError("price")}
          hint={
            Number.isFinite(Number(watch("price"))) && watch("price").trim() !== ""
              ? `${formatPrice(Number(watch("price"))).headline} · ${formatRupees(
                  Number(watch("price"))
                )}`
              : "Store the full rupee amount"
          }
          required
        />
        <Input label="Colour" {...register("colour")} error={fieldError("colour")} required />
        <Select label="Showroom" {...register("showroomId")} error={fieldError("showroomId")}>
          <option value="">Choose a showroom</option>
          {(showroomsQuery.data ?? []).map((showroom) => (
            <option key={showroom.id} value={showroom.id}>
              {showroom.name}
            </option>
          ))}
        </Select>
      </FormSection>

      <FormSection
        title="Specifications"
        description="Every specification is shown on the public dossier. Distances and capacities are real values."
        columns={3}
      >
        <Select label="Fuel" {...register("fuelType")} error={fieldError("fuelType")}>
          {FUEL_TYPES.map((fuel) => (
            <option key={fuel} value={fuel}>
              {FUEL_TYPE_LABELS[fuel]}
            </option>
          ))}
        </Select>
        <Input
          label="BS norm"
          {...register("bsNorm")}
          error={fieldError("bsNorm")}
          placeholder="BS6 Phase 2"
          required
        />
        <Select label="Transmission" {...register("transmission")} error={fieldError("transmission")}>
          {TRANSMISSIONS.map((transmission) => (
            <option key={transmission} value={transmission}>
              {TRANSMISSION_LABELS[transmission]}
            </option>
          ))}
        </Select>
        <Select label="Owners" {...register("ownerCount")} error={fieldError("ownerCount")}>
          <option value="1">1st owner</option>
          <option value="2">2nd owner</option>
          <option value="3">3rd owner or more</option>
        </Select>
        <Input
          label="Kilometres driven"
          type="number"
          min={0}
          {...register("kmsDriven")}
          error={fieldError("kmsDriven")}
          required
        />
        <Input
          label="Registration code"
          {...register("registrationCode")}
          error={fieldError("registrationCode")}
          placeholder="DL-01"
          hint="State code and district, e.g. MH-12 or DD."
          required
        />
        <Select label="Insurance type" {...register("insuranceType")} error={fieldError("insuranceType")}>
          {INSURANCE_TYPES.map((insurance) => (
            <option key={insurance} value={insurance}>
              {INSURANCE_TYPE_LABELS[insurance]}
            </option>
          ))}
        </Select>
        <Input
          label="Insurance valid till"
          type="date"
          {...register("insuranceValidTill")}
          error={fieldError("insuranceValidTill")}
          required
        />
        <Input
          label="Engine (cc)"
          type="number"
          min={0}
          {...register("engineCc")}
          error={fieldError("engineCc")}
          hint="Use 0 for a pure electric car."
          required
        />
        <Input
          label="Power (bhp)"
          type="number"
          min={1}
          {...register("powerBhp")}
          error={fieldError("powerBhp")}
          required
        />
        <Input
          label="Seats"
          type="number"
          min={1}
          max={12}
          {...register("seats")}
          error={fieldError("seats")}
          required
        />
        <Input
          label="Service package"
          {...register("servicePackage")}
          error={fieldError("servicePackage")}
          placeholder="BMW BSI Plus"
        />
        <Input
          label="Service package valid till"
          type="date"
          {...register("servicePackageValidTill")}
          error={fieldError("servicePackageValidTill")}
        />
        <Input
          label="Warranty text"
          {...register("warrantyText")}
          error={fieldError("warrantyText")}
          placeholder="Extended warranty till 18 Mar 2028"
        />
      </FormSection>

      <FormSection
        title="RCB Assurance"
        description="Tick only what you have verified for this car."
      >
        {(
          [
            ["nonAccidental", "Non Accidental"],
            ["nonFlooded", "Non Flooded"],
            ["genuineKms", "Genuine Kilometres"],
            ["serviceHistory", "Service History"],
            ["cleanPaperwork", "Clean Paperwork"]
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center gap-3 rounded-xl border border-line/10 bg-surface-raised/40 px-4 py-3"
          >
            <input
              type="checkbox"
              checked={assurance[key]}
              onChange={(event) =>
                setAssurance((current) => ({ ...current, [key]: event.target.checked }))
              }
              className="h-4 w-4 accent-[rgb(var(--gold))]"
            />
            <span className="text-sm">{label}</span>
          </label>
        ))}
        <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">
          Tick only what you have verified for this car. “Single Owner” comes from the owner
          count above.
        </p>
      </FormSection>

      <FormSection
        title="Custom specs"
        description="Key/value specifications that do not belong in the fixed fields, such as boot space or drive type."
      >
        <div className="sm:col-span-2 lg:col-span-3">
          <div className="space-y-2">
            {customSpecs.map((row) => (
              <div key={row.key} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <Input
                  aria-label="Specification label"
                  placeholder="Boot space"
                  value={row.label}
                  onChange={(event) =>
                    setCustomSpecs((current) =>
                      current.map((item) =>
                        item.key === row.key ? { ...item, label: event.target.value } : item
                      )
                    )
                  }
                />
                <Input
                  aria-label="Specification value"
                  placeholder="550 litres"
                  value={row.value}
                  onChange={(event) =>
                    setCustomSpecs((current) =>
                      current.map((item) =>
                        item.key === row.key ? { ...item, value: event.target.value } : item
                      )
                    )
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove specification"
                  onClick={() =>
                    setCustomSpecs((current) => current.filter((item) => item.key !== row.key))
                  }
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() =>
              setCustomSpecs((current) => [
                ...current,
                { key: rowKey(), label: "", value: "" }
              ])
            }
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add custom spec
          </Button>
        </div>
      </FormSection>

      <FormSection
        title="Features & documents"
        description="Press Enter or comma to add a tag. Remove one with its × button."
      >
        <div className="sm:col-span-2 lg:col-span-3">
          <TagInput label="Features" values={features} onChange={setFeatures} placeholder="Panoramic sunroof" />
          <div className="mt-4">
            <TagInput
              label="Documents available"
              values={documents}
              onChange={setDocuments}
              placeholder="Original RC"
            />
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Inspection checklist"
        description="Every point travels with the car. Record a note for anything that failed."
      >
        <div className="space-y-2 sm:col-span-2 lg:col-span-3">
          {inspections.map((item) => (
            <div
              key={item.key}
              className="grid gap-2 rounded-xl border border-line/10 bg-surface-raised/30 p-3 sm:grid-cols-[1.2fr_7rem_1.5fr_auto]"
            >
              <Input
                aria-label="Inspection point"
                value={item.name}
                onChange={(event) =>
                  setInspections((current) =>
                    current.map((row) =>
                      row.key === item.key ? { ...row, name: event.target.value } : row
                    )
                  )
                }
              />
              <Select
                aria-label={`Result for ${item.name}`}
                value={item.result}
                onChange={(event) =>
                  setInspections((current) =>
                    current.map((row) =>
                      row.key === item.key
                        ? { ...row, result: event.target.value as "PASS" | "FAIL" }
                        : row
                    )
                  )
                }
                className="h-11"
              >
                <option value="PASS">Pass</option>
                <option value="FAIL">Fail</option>
              </Select>
              <Input
                aria-label={`Note for ${item.name}`}
                placeholder="Optional note"
                value={item.note}
                onChange={(event) =>
                  setInspections((current) =>
                    current.map((row) =>
                      row.key === item.key ? { ...row, note: event.target.value } : row
                    )
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${item.name}`}
                onClick={() =>
                  setInspections((current) => current.filter((row) => row.key !== item.key))
                }
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              setInspections((current) => [
                ...current,
                { key: rowKey(), name: "", result: "PASS", note: "" }
              ])
            }
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add inspection point
          </Button>
        </div>
      </FormSection>

      <FormSection
        title="Description"
        description="The story of the car: ownership, condition, service history and anything a buyer should know."
      >
        <div className="sm:col-span-2 lg:col-span-3">
          <textarea
            {...register("description")}
            rows={7}
            aria-label="Vehicle description"
            className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted/70 focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
            placeholder="One owner, full service history, original paint…"
          />
        </div>
      </FormSection>

      <FormSection
        title="Images"
        description="Drag to reorder, choose the cover and delete photos. The first photo appears on listing cards."
      >
        <div className="sm:col-span-2 lg:col-span-3">
          {mode === "edit" && carQuery.data ? (
            <CarImageManager
              carId={carQuery.data.id}
              images={carQuery.data.images}
              canEdit
              onUpdated={onImagesUpdated}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-line/20 bg-surface-raised/30 px-5 py-7 text-center">
              <p className="text-sm font-medium">Save the car first to add photos</p>
              <p className="mt-1 text-xs text-muted">
                After saving, this section accepts drag-and-drop uploads, reordering and a cover
                choice.
              </p>
            </div>
          )}
        </div>
      </FormSection>

      <FormSection
        title="Status & featured"
        description="Draft vehicles stay out of the public catalogue. Featured cars appear in the homepage selection."
      >
        <Select label="Status" {...register("status")} error={fieldError("status")}>
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {CAR_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
        <Input
          label="Reserved until"
          type="date"
          {...register("reservedUntil")}
          error={fieldError("reservedUntil")}
          hint="Used when the status is Reserved."
        />
        {isOwner ? (
          <Input
            label="Token amount (₹)"
            type="number"
            min={0}
            {...register("tokenAmount")}
            error={fieldError("tokenAmount")}
          />
        ) : null}
        <Input
          label="Featured order"
          type="number"
          min={0}
          max={999}
          {...register("featuredOrder")}
          error={fieldError("featuredOrder")}
          hint="Lower numbers appear first. Leave blank to append to the featured list."
        />
        <label className="flex items-center gap-3 rounded-xl border border-line/10 bg-surface-raised/40 px-4 py-3 sm:col-span-2 lg:col-span-3">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(event) => setIsFeatured(event.target.checked)}
            className="h-4 w-4 accent-[rgb(var(--gold))]"
          />
          <span className="text-sm">
            Featured vehicle
            <span className="block text-xs text-muted">
              Appears in the homepage selection and search featured filter.
            </span>
          </span>
        </label>
        {watchStatus === "RESERVED" ? (
          <p className="text-xs text-muted sm:col-span-2 lg:col-span-3">
            <Badge variant="warning">Reserved</Badge>{" "}
            The reservation is released automatically when the reserved-until date passes.
          </p>
        ) : null}
      </FormSection>

      <FormSection
        title="SEO"
        description="Leave blank to generate a title and description from the vehicle. The cover photo is used when no social image is set."
      >
        <Input
          label="SEO title"
          {...register("seoTitle")}
          error={fieldError("seoTitle")}
          hint="Up to 120 characters."
        />
        <Input
          label="Social image URL"
          {...register("ogImage")}
          error={fieldError("ogImage")}
          placeholder="/uploads/cars/…-01.webp"
        />
        <div className="sm:col-span-2 lg:col-span-3">
          <label className="mb-2 block text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            SEO description
          </label>
          <textarea
            {...register("seoDescription")}
            rows={3}
            className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm leading-relaxed text-foreground focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
          />
          {fieldError("seoDescription") ? (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {fieldError("seoDescription")}
            </p>
          ) : null}
        </div>
      </FormSection>

      {isOwner ? (
        <FormSection
          title="Stock & costs"
          description="Owner-only acquisition and sale figures. Managers never receive these fields."
        >
          <Input
            label="Purchase date"
            type="date"
            {...register("purchaseDate")}
            error={fieldError("purchaseDate")}
          />
          <Input
            label="Purchase price (₹)"
            type="number"
            min={0}
            {...register("purchasePrice")}
            error={fieldError("purchasePrice")}
          />
          <Input
            label="Floor price (₹)"
            type="number"
            min={0}
            {...register("floorPrice")}
            error={fieldError("floorPrice")}
            hint="The lowest acceptable sale price."
          />
          <Input
            label="Sold price (₹)"
            type="number"
            min={0}
            {...register("soldPrice")}
            error={fieldError("soldPrice")}
          />
          <Input
            label="Sold date"
            type="date"
            {...register("soldDate")}
            error={fieldError("soldDate")}
          />
          <Input
            label="Buyer name"
            {...register("buyerName")}
            error={fieldError("buyerName")}
          />
          <Input
            label="Buyer phone"
            {...register("buyerPhone")}
            error={fieldError("buyerPhone")}
            autoComplete="tel"
          />

          <div className="grid gap-3 sm:col-span-2 lg:col-span-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line/10 bg-surface-raised/40 px-4 py-3">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
                Days in stock
              </p>
              <p className="mt-1 font-serif text-2xl">
                {daysInStock === null ? "—" : `${daysInStock} day${daysInStock === 1 ? "" : "s"}`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {watchPurchaseDate
                  ? `From ${formatDate(`${watchPurchaseDate}T00:00:00.000Z`)}${
                      watchSoldDate ? ` to sale` : " to today"
                    }`
                  : "Add the purchase date to start tracking."}
              </p>
            </div>
            <div className="rounded-xl border border-line/10 bg-surface-raised/40 px-4 py-3">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted">
                Calculated profit
              </p>
              <p
                className={cn(
                  "mt-1 font-serif text-2xl",
                  profit === null ? "" : profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                )}
              >
                {profit === null ? "—" : formatRupees(profit)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Sold price − purchase price − {formatRupees(expensesTotal)} expenses
              </p>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
                  Expenses
                </p>
                <p className="text-xs text-muted">
                  Transport, detailing, workshop work and anything else spent on this car.
                </p>
              </div>
              <p className="text-sm font-medium">Total {formatRupees(expensesTotal)}</p>
            </div>
            <div className="mt-3 space-y-2">
              {expenses.map((expense) => (
                <div
                  key={expense.key}
                  className="grid gap-2 rounded-xl border border-line/10 bg-surface-raised/30 p-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
                >
                  <Input
                    aria-label="Expense label"
                    placeholder="Inbound transport"
                    value={expense.label}
                    onChange={(event) =>
                      setExpenses((current) =>
                        current.map((row) =>
                          row.key === expense.key ? { ...row, label: event.target.value } : row
                        )
                      )
                    }
                  />
                  <Input
                    aria-label="Expense amount"
                    type="number"
                    min={0}
                    placeholder="Amount"
                    value={expense.amount}
                    onChange={(event) =>
                      setExpenses((current) =>
                        current.map((row) =>
                          row.key === expense.key ? { ...row, amount: event.target.value } : row
                        )
                      )
                    }
                  />
                  <Input
                    aria-label="Expense date"
                    type="date"
                    value={expense.date}
                    onChange={(event) =>
                      setExpenses((current) =>
                        current.map((row) =>
                          row.key === expense.key ? { ...row, date: event.target.value } : row
                        )
                      )
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove expense"
                    onClick={() =>
                      setExpenses((current) => current.filter((row) => row.key !== expense.key))
                    }
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() =>
                setExpenses((current) => [
                  ...current,
                  { key: rowKey(), label: "", amount: "", date: todayInput() }
                ])
              }
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Add expense
            </Button>
          </div>
        </FormSection>
      ) : null}

      <div className="sticky bottom-4 z-20 rounded-2xl border border-line/15 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
        {formError ? (
          <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 px-2 text-xs" aria-live="polite">
            {saving !== null ? (
              <span className="text-muted">Saving…</span>
            ) : isDirtyForm ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-gold" />
                <span className="font-semibold text-gold">Unsaved changes</span>
              </>
            ) : (
              <>
                <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span className="text-muted">All changes saved</span>
              </>
            )}
            <span className="hidden text-muted md:inline">
              {mode === "create"
                ? "New cars start as drafts unless you publish."
                : "Saving records an audit entry and any price or status change keeps its history."}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/inventory" className="text-sm text-muted underline-offset-4 hover:text-gold hover:underline">
              Cancel
            </Link>
            {mode === "create" ? (
              <Button
                variant="secondary"
                onClick={() => void submitDraft()}
                disabled={saving !== null}
              >
                {saving === "draft" ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Save aria-hidden="true" className="h-4 w-4" />
                )}
                Save draft
              </Button>
            ) : watchStatus !== "AVAILABLE" ? (
              <Button
                variant="secondary"
                onClick={() => void submitPublish()}
                disabled={saving !== null}
              >
                {saving === "publish" ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Check aria-hidden="true" className="h-4 w-4" />
                )}
                Publish
              </Button>
            ) : null}
            <Button type="submit" disabled={saving !== null}>
              {saving === "save" ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <IndianRupee aria-hidden="true" className="h-4 w-4" />
                  {mode === "create" ? "Create car" : "Save changes"}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function FormSection({
  title,
  description,
  children,
  columns = 3
}: {
  title: string;
  description: string;
  children: ReactNode;
  columns?: 2 | 3;
}) {
  return (
    <section className="rounded-2xl border border-line/10 bg-surface/55 p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="font-serif text-2xl">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <div
        className={cn(
          "grid gap-4",
          columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
        )}
      >
        {children}
      </div>
    </section>
  );
}

function TagInput({
  label,
  values,
  onChange,
  placeholder
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");

  const commit = () => {
    const parts = draft
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...values];
    for (const part of parts) {
      if (!next.some((value) => value.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    onChange(next);
    setDraft("");
  };

  return (
    <div>
      <label className="mb-2 block text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
        {label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              commit();
            }
          }}
          placeholder={placeholder}
        />
        <Button variant="secondary" onClick={commit} disabled={!draft.trim()}>
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add
        </Button>
      </div>
      {values.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((value) => (
            <li
              key={value}
              className="inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-foreground/[0.04] py-1 pl-3 pr-1 text-xs"
            >
              {value}
              <button
                type="button"
                aria-label={`Remove ${value}`}
                onClick={() => onChange(values.filter((item) => item !== value))}
                className="grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-red-500/10 hover:text-red-500"
              >
                <X aria-hidden="true" className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
