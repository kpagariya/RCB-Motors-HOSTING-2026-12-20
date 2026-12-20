import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, Loader2, Pencil, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import {
  carSeoAdminSchema,
  pageSeoAdminSchema,
  type CarSeoAdmin,
  type PageSeoAdmin
} from "@rcbmotors/shared";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/utils";

const pagesSchema = z.array(pageSeoAdminSchema);
const carsSchema = z.array(carSeoAdminSchema);

const SITE_FALLBACK = "RCB Motors — Curated Luxury Automobiles";

function Counter({
  value,
  ideal,
  max
}: {
  value: number;
  ideal: { min: number; max: number };
  max: number;
}) {
  const tone =
    value === 0
      ? "text-muted"
      : value > max
        ? "text-red-500"
        : value < ideal.min
          ? "text-amber-500"
          : "text-emerald-500";
  return (
    <span className={cn("text-[0.68rem] tabular-nums", tone)}>
      {value} characters
      {value > max ? ` · ${value - max} over` : ""}
    </span>
  );
}

function GooglePreview({
  title,
  description,
  path,
  name = SITE_FALLBACK
}: {
  title: string;
  description: string;
  path: string;
  name?: string;
}) {
  return (
    <div className="rounded-xl border border-line/10 bg-[#fff] p-4 text-left">
      <p className="truncate text-xs text-[#202124]">{name}</p>
      <p className="mt-1 truncate text-xs text-[#4d5156]">
        rcbmotors.in<span className="text-[#5f6368]">{path}</span>
      </p>
      <p className="mt-1 line-clamp-2 text-base leading-snug text-[#1a0dab]">
        {title || "Page title"}
      </p>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4d5156]">
        {description || "Page description"}
      </p>
    </div>
  );
}

function PageEditor({
  page,
  onClose,
  onSaved
}: {
  page: PageSeoAdmin;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(page.title);
  const [description, setDescription] = useState(page.description);
  const [ogImage, setOgImage] = useState(page.ogImage ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      let id = page.id;
      if (id.startsWith("default:")) {
        const created = await apiPost(
          "/admin/seo/pages",
          { path: page.path },
          pageSeoAdminSchema
        );
        id = created.id;
      }
      await apiPatch(
        `/admin/seo/pages/${id}`,
        { title, description, ogImage },
        pageSeoAdminSchema
      );
      toast.success("Page SEO saved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "The page SEO could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Badge variant="outline">{page.path}</Badge>
        <Counter value={title.length} ideal={{ min: 30, max: 60 }} max={60} />
      </div>
      <Input
        label="Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
      />
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="page-description" className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Description
          </label>
          <Counter value={description.length} ideal={{ min: 70, max: 160 }} max={160} />
        </div>
        <textarea
          id="page-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={320}
          className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm outline-none focus:border-gold/60"
        />
      </div>
      <Input
        label="Social image URL"
        value={ogImage}
        onChange={(event) => setOgImage(event.target.value)}
        placeholder="/uploads/content/…"
      />
      <GooglePreview title={title} description={description} path={page.path} />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save page SEO
        </Button>
      </div>
    </form>
  );
}

function CarEditor({
  car,
  onClose,
  onSaved
}: {
  car: CarSeoAdmin;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(car.seoTitle);
  const [description, setDescription] = useState(car.seoDescription);
  const [slug, setSlug] = useState(car.slug);
  const [ogImage, setOgImage] = useState(car.ogImage ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiPatch(
        `/admin/seo/cars/${car.id}`,
        { seoTitle: title, seoDescription: description, slug, ogImage },
        carSeoAdminSchema
      );
      toast.success("Vehicle SEO saved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "The vehicle SEO could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="outline">{car.stockId}</Badge>
        <Link
          to={`/collection/${car.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1 text-xs text-gold hover:underline"
        >
          View page <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
      <Input
        label="SEO title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
        hint={`${title.length} characters`}
      />
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="car-description" className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            SEO description
          </label>
          <Counter value={description.length} ideal={{ min: 70, max: 160 }} max={160} />
        </div>
        <textarea
          id="car-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={320}
          className="w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm outline-none focus:border-gold/60"
        />
      </div>
      <Input
        label="Slug"
        value={slug}
        onChange={(event) => setSlug(event.target.value)}
        hint="Lower-case words separated by hyphens. Changing it breaks existing links."
      />
      <Input
        label="Social image URL"
        value={ogImage}
        onChange={(event) => setOgImage(event.target.value)}
        placeholder="Defaults to the cover image"
      />
      <GooglePreview
        title={title || `${car.title} for sale | RCB Motors`}
        description={description}
        path={`/collection/${slug}`}
      />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save vehicle SEO
        </Button>
      </div>
    </form>
  );
}

export function AdminSeo() {
  const queryClient = useQueryClient();
  const [editingPage, setEditingPage] = useState<PageSeoAdmin | null>(null);
  const [editingCar, setEditingCar] = useState<CarSeoAdmin | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const pages = useQuery({
    queryKey: ["admin", "seo", "pages"],
    queryFn: ({ signal }) => apiGet("/admin/seo/pages", pagesSchema, signal)
  });
  const cars = useQuery({
    queryKey: ["admin", "seo", "cars", query],
    queryFn: ({ signal }) =>
      apiGet(
        `/admin/seo/cars${query ? `?q=${encodeURIComponent(query)}` : ""}`,
        carsSchema,
        signal
      )
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "seo"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Search"
        title="SEO"
        description="Page and vehicle metadata, with fallbacks used when a field is left blank."
      />

      <section aria-labelledby="page-seo">
        <div className="flex items-end justify-between gap-3">
          <h3 id="page-seo" className="font-serif text-2xl">
            Pages
          </h3>
          <p className="text-xs text-muted">Editable titles, descriptions and social images.</p>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {pages.isPending ? (
            <Card className="space-y-3 p-6" aria-busy="true">
              {[0, 1].map((index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-56 max-w-full" />
                </div>
              ))}
              <span className="sr-only">Loading page SEO…</span>
            </Card>
          ) : (
            pages.data?.map((page) => (
              <Card key={page.path} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[0.62rem] uppercase tracking-[0.14em] text-muted">{page.path}</p>
                    <p className="mt-1 truncate text-sm font-medium">{page.title}</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${page.path}`} onClick={() => setEditingPage(page)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                  {page.description}
                </p>
                <p className="mt-2 text-[0.62rem] text-muted">
                  {page.id.startsWith("default:") ? "Using defaults" : "Saved"}
                </p>
              </Card>
            ))
          )}
        </div>
      </section>

      <section aria-labelledby="car-seo">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="car-seo" className="font-serif text-2xl">
              Vehicles
            </h3>
            <p className="mt-1 text-xs text-muted">
              Each car has a generated fallback; override it here.
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search car or stock ID"
              className="h-9 w-56 rounded-full border border-line/15 bg-surface-raised/70 pl-9 pr-3 text-sm outline-none focus:border-gold/60"
            />
          </div>
        </div>
        <Card className="mt-3 overflow-hidden">
          {cars.isPending ? (
            <div className="space-y-3 p-5" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
              <span className="sr-only">Loading vehicles…</span>
            </div>
          ) : cars.data?.length ? (
            <ul className="divide-y divide-line/10">
              {cars.data.map((car) => (
                <li key={car.id} className="flex flex-wrap items-center gap-3 p-4">
                  {car.coverImage ? (
                    <img src={car.coverImage} alt="" className="h-10 w-16 rounded-md border border-line/10 object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      <span className="text-xs text-muted">{car.stockId}</span> {car.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted">{car.seoDescription}</p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Edit SEO for ${car.stockId}`} onClick={() => setEditingCar(car)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-6 text-sm text-muted">No vehicles match that search.</p>
          )}
        </Card>
      </section>

      <Modal
        open={Boolean(editingPage)}
        onOpenChange={(open) => !open && setEditingPage(null)}
        title="Page SEO"
        description="Shown in search results and social previews."
        className="max-w-xl"
      >
        {editingPage ? (
          <PageEditor
            page={editingPage}
            onClose={() => setEditingPage(null)}
            onSaved={invalidate}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editingCar)}
        onOpenChange={(open) => !open && setEditingCar(null)}
        title="Vehicle SEO"
        description="The title, description and slug for one listing."
        className="max-w-xl"
      >
        {editingCar ? (
          <CarEditor
            car={editingCar}
            onClose={() => setEditingCar(null)}
            onSaved={invalidate}
          />
        ) : null}
      </Modal>
    </div>
  );
}
