import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  bannerAdminSchema,
  blogPostAdminSchema,
  contentUploadResponseSchema,
  faqAdminSchema,
  showroomAdminSchema,
  successSchema,
  testimonialAdminSchema,
  type BannerAdmin,
  type BlogPostAdmin,
  type FaqAdmin,
  type ShowroomAdmin,
  type TestimonialAdmin
} from "@rcbmotors/shared";
import { z } from "zod";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ConfirmDeleteDialog } from "../../components/admin/ConfirmDeleteDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { usePasteImages } from "../../hooks/usePasteImages";
import { apiDelete, apiGet, apiPatch, apiPost, apiUpload } from "../../lib/api";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/format";
import { cn } from "../../lib/utils";

const showroomsSchema = z.array(showroomAdminSchema);
const bannersSchema = z.array(bannerAdminSchema);
const testimonialsSchema = z.array(testimonialAdminSchema);
const faqsSchema = z.array(faqAdminSchema);
const postsSchema = z.array(blogPostAdminSchema);

type Tab = "showrooms" | "banners" | "testimonials" | "faqs" | "blog";

const tabs: Array<{ key: Tab; label: string }> = [
  { key: "showrooms", label: "Showrooms" },
  { key: "banners", label: "Banners" },
  { key: "testimonials", label: "Testimonials" },
  { key: "faqs", label: "FAQs" },
  { key: "blog", label: "Journal" }
];

const BANNER_PLACEMENTS = ["HOME_HERO", "HOME_SECONDARY", "FINANCE", "ABOUT_HERO"] as const;
const PLACEMENT_LABELS: Record<(typeof BANNER_PLACEMENTS)[number], string> = {
  HOME_HERO: "Home hero",
  HOME_SECONDARY: "Home secondary",
  FINANCE: "Finance",
  ABOUT_HERO: "About hero"
};

function fieldString(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function nullable(value: string): string | null {
  return value ? value : null;
}

function ImageUpload({
  name,
  initialValue,
  label = "Image"
}: {
  name: string;
  initialValue: string;
  label?: string;
}) {
  const [value, setValue] = useState(initialValue);
  const [uploading, setUploading] = useState(false);

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const result = await apiUpload(
        "/admin/content/upload",
        formData,
        contentUploadResponseSchema
      );
      setValue(result.url);
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(errorMessage(error, "The image could not be uploaded."));
    } finally {
      setUploading(false);
    }
  };

  const pasteZone = usePasteImages<HTMLDivElement>({
    onPasteFiles: (files) => {
      const file = files[0];
      if (!file) return;
      if (uploading) {
        toast("Please wait for the current upload to finish.");
        return;
      }
      void uploadFile(file);
    }
  });

  return (
    <div
      {...pasteZone}
      tabIndex={0}
      aria-label={`${label}. Paste an image with Ctrl+V, or choose a file.`}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.focus();
      }}
      className="space-y-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
    >
      <input type="hidden" name={name} value={value} />
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <img src={value} alt="" className="h-16 w-24 rounded-lg border border-line/15 object-cover" />
        ) : null}
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line/20 px-4 py-2 text-xs text-foreground hover:border-gold/40">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
          {uploading ? "Uploading…" : "Upload image"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadFile(file);
            }}
          />
        </label>
        <span className="text-xs text-muted">…or copy an image and paste it here (Ctrl+V).</span>
      </div>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="/uploads/content/…"
        className="h-10 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-3 text-sm outline-none focus:border-gold/60"
      />
    </div>
  );
}

function EmptyRow({ label }: { label: string }) {
  return <p className="p-6 text-sm text-muted">No {label} yet. Use the button above to add one.</p>;
}

function LoadingRows() {
  return (
    <div className="space-y-3 p-5" aria-busy="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-12 w-20 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-52 max-w-full" />
            <Skeleton className="h-3 w-36" />
          </div>
          <Skeleton className="hidden h-6 w-16 rounded-full sm:block" />
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

const TAB_KEYS: Tab[] = ["showrooms", "banners", "testimonials", "faqs", "blog"];

export function AdminContent() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(() =>
    tabParam && (TAB_KEYS as string[]).includes(tabParam) ? (tabParam as Tab) : "showrooms"
  );
  const [deleteTarget, setDeleteTarget] = useState<{ key: Tab; id: string; label: string } | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Sidebar deep links (e.g. Website → Banners) switch the tab.
  useEffect(() => {
    if (tabParam && (TAB_KEYS as string[]).includes(tabParam)) {
      setTab(tabParam as Tab);
    }
  }, [tabParam]);
  const [editing, setEditing] = useState<
    ShowroomAdmin | BannerAdmin | TestimonialAdmin | FaqAdmin | BlogPostAdmin | "new" | null
  >(null);
  const [saving, setSaving] = useState(false);

  const showrooms = useQuery({
    queryKey: ["admin", "content", "showrooms"],
    queryFn: ({ signal }) => apiGet("/admin/content/showrooms", showroomsSchema, signal)
  });
  const banners = useQuery({
    queryKey: ["admin", "content", "banners"],
    queryFn: ({ signal }) => apiGet("/admin/content/banners", bannersSchema, signal)
  });
  const testimonials = useQuery({
    queryKey: ["admin", "content", "testimonials"],
    queryFn: ({ signal }) => apiGet("/admin/content/testimonials", testimonialsSchema, signal)
  });
  const faqs = useQuery({
    queryKey: ["admin", "content", "faqs"],
    queryFn: ({ signal }) => apiGet("/admin/content/faqs", faqsSchema, signal)
  });
  const posts = useQuery({
    queryKey: ["admin", "content", "blog"],
    queryFn: ({ signal }) => apiGet("/admin/content/blog", postsSchema, signal)
  });

  const invalidate = (key: Tab) => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "content", key] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const { key, id } = deleteTarget;
    setDeleting(true);
    try {
      await apiDelete(`/admin/content/${key}/${id}`, successSchema);
      toast.success("Deleted");
      setDeleteTarget(null);
      invalidate(key);
    } catch (error) {
      toast.error(errorMessage(error, "The item could not be deleted."));
    } finally {
      setDeleting(false);
    }
  };

  const move = async (items: ShowroomAdmin[], index: number, direction: -1 | 1) => {
    const next = [...items];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const first = next[index];
    const second = next[target];
    if (!first || !second) return;
    next[index] = second;
    next[target] = first;
    try {
      await apiPatch(
        "/admin/content/showrooms/reorder",
        { ids: next.map((item) => item.id) },
        successSchema
      );
      invalidate("showrooms");
    } catch (error) {
      toast.error(errorMessage(error, "The order could not be saved."));
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      if (tab === "showrooms") {
        const payload = {
          name: fieldString(form, "name"),
          slug: fieldString(form, "slug") || undefined,
          addressLine1: fieldString(form, "addressLine1"),
          addressLine2: nullable(fieldString(form, "addressLine2")),
          city: fieldString(form, "city"),
          state: fieldString(form, "state"),
          pincode: fieldString(form, "pincode"),
          phone: fieldString(form, "phone"),
          email: nullable(fieldString(form, "email")),
          mapUrl: nullable(fieldString(form, "mapUrl")),
          openingHours: fieldString(form, "openingHours"),
          isActive: form.get("isActive") === "on",
          order: Number(form.get("order") ?? 0)
        };
        if (editing && editing !== "new") {
          await apiPatch(`/admin/content/showrooms/${(editing as ShowroomAdmin).id}`, payload, showroomAdminSchema);
        } else {
          await apiPost("/admin/content/showrooms", payload, showroomAdminSchema);
        }
      } else if (tab === "banners") {
        const payload = {
          title: fieldString(form, "title"),
          subtitle: nullable(fieldString(form, "subtitle")),
          imageUrl: fieldString(form, "imageUrl"),
          linkUrl: nullable(fieldString(form, "linkUrl")),
          placement: fieldString(form, "placement"),
          isActive: form.get("isActive") === "on",
          order: Number(form.get("order") ?? 0),
          startsAt: nullable(fieldString(form, "startsAt")),
          endsAt: nullable(fieldString(form, "endsAt"))
        };
        if (editing && editing !== "new") {
          await apiPatch(`/admin/content/banners/${(editing as BannerAdmin).id}`, payload, bannerAdminSchema);
        } else {
          await apiPost("/admin/content/banners", payload, bannerAdminSchema);
        }
      } else if (tab === "testimonials") {
        const payload = {
          name: fieldString(form, "name"),
          city: fieldString(form, "city"),
          rating: Number(form.get("rating") ?? 5),
          quote: fieldString(form, "quote"),
          carName: nullable(fieldString(form, "carName")),
          isPublished: form.get("isPublished") === "on",
          order: Number(form.get("order") ?? 0)
        };
        if (editing && editing !== "new") {
          await apiPatch(`/admin/content/testimonials/${(editing as TestimonialAdmin).id}`, payload, testimonialAdminSchema);
        } else {
          await apiPost("/admin/content/testimonials", payload, testimonialAdminSchema);
        }
      } else if (tab === "faqs") {
        const payload = {
          question: fieldString(form, "question"),
          answer: fieldString(form, "answer"),
          category: fieldString(form, "category") || "General",
          order: Number(form.get("order") ?? 0),
          isPublished: form.get("isPublished") === "on"
        };
        if (editing && editing !== "new") {
          await apiPatch(`/admin/content/faqs/${(editing as FaqAdmin).id}`, payload, faqAdminSchema);
        } else {
          await apiPost("/admin/content/faqs", payload, faqAdminSchema);
        }
      } else {
        const payload = {
          title: fieldString(form, "title"),
          slug: fieldString(form, "slug") || undefined,
          excerpt: fieldString(form, "excerpt"),
          content: fieldString(form, "content"),
          coverImage: fieldString(form, "coverImage"),
          author: fieldString(form, "author"),
          category: fieldString(form, "category") || "Buying Guide",
          readMinutes: Number(form.get("readMinutes") ?? 5),
          isPublished: form.get("isPublished") === "on",
          publishedAt: nullable(fieldString(form, "publishedAt")),
          seoTitle: nullable(fieldString(form, "seoTitle")),
          seoDescription: nullable(fieldString(form, "seoDescription"))
        };
        if (editing && editing !== "new") {
          await apiPatch(`/admin/content/blog/${(editing as BlogPostAdmin).id}`, payload, blogPostAdminSchema);
        } else {
          await apiPost("/admin/content/blog", payload, blogPostAdminSchema);
        }
      }
      toast.success("Saved");
      invalidate(tab);
      setEditing(null);
    } catch (error) {
      toast.error(errorMessage(error, "The item could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const counts: Record<Tab, number> = {
    showrooms: showrooms.data?.length ?? 0,
    banners: banners.data?.length ?? 0,
    testimonials: testimonials.data?.length ?? 0,
    faqs: faqs.data?.length ?? 0,
    blog: posts.data?.length ?? 0
  };

  const openNew = () => setEditing("new");

  const editor = (() => {
    if (!editing) return null;
    const item = editing === "new" ? null : editing;
    const key = item ? item.id : "new";
    return (
      <Modal
        open
        onOpenChange={(open) => !open && setEditing(null)}
        title={`${item ? "Edit" : "New"} ${tab === "blog" ? "post" : tab.replace(/s$/, "")}`}
        className="max-w-2xl"
      >
        <form key={key} onSubmit={submit} className="space-y-4">
          {tab === "showrooms" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="name" label="Name" defaultValue={(item as ShowroomAdmin)?.name ?? ""} required />
                <Input name="slug" label="Slug (optional)" defaultValue={(item as ShowroomAdmin)?.slug ?? ""} />
                <Input name="addressLine1" label="Address line 1" defaultValue={(item as ShowroomAdmin)?.addressLine1 ?? ""} required />
                <Input name="addressLine2" label="Address line 2" defaultValue={(item as ShowroomAdmin)?.addressLine2 ?? ""} />
                <Input name="city" label="City" defaultValue={(item as ShowroomAdmin)?.city ?? ""} required />
                <Input name="state" label="State" defaultValue={(item as ShowroomAdmin)?.state ?? ""} required />
                <Input name="pincode" label="Pincode" defaultValue={(item as ShowroomAdmin)?.pincode ?? ""} required />
                <Input name="phone" label="Phone" defaultValue={(item as ShowroomAdmin)?.phone ?? ""} required />
                <Input name="email" label="Email" type="email" defaultValue={(item as ShowroomAdmin)?.email ?? ""} />
                <Input name="order" label="Order" type="number" min={0} defaultValue={(item as ShowroomAdmin)?.order ?? 0} />
              </div>
              <Input name="openingHours" label="Opening hours" defaultValue={(item as ShowroomAdmin)?.openingHours ?? "Mon–Sun · 10:00–19:30"} required />
              <Input name="mapUrl" label="Map embed URL" defaultValue={(item as ShowroomAdmin)?.mapUrl ?? ""} hint="Use a Google Maps embed URL." />
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="isActive" defaultChecked={(item as ShowroomAdmin)?.isActive ?? true} className="h-4 w-4 accent-gold" />
                Active on the public site
              </label>
            </>
          ) : null}

          {tab === "banners" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="title" label="Title" defaultValue={(item as BannerAdmin)?.title ?? ""} required />
                <Select name="placement" label="Placement" defaultValue={(item as BannerAdmin)?.placement ?? "HOME_HERO"}>
                  {BANNER_PLACEMENTS.map((placement) => (
                    <option key={placement} value={placement}>
                      {PLACEMENT_LABELS[placement]}
                    </option>
                  ))}
                </Select>
              </div>
              <Input name="subtitle" label="Subtitle" defaultValue={(item as BannerAdmin)?.subtitle ?? ""} />
              <ImageUpload name="imageUrl" initialValue={(item as BannerAdmin)?.imageUrl ?? ""} label="Banner image" />
              <Input name="linkUrl" label="Link" defaultValue={(item as BannerAdmin)?.linkUrl ?? ""} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Input name="order" label="Order" type="number" min={0} defaultValue={(item as BannerAdmin)?.order ?? 0} />
                <Input name="startsAt" label="Starts" type="date" defaultValue={(item as BannerAdmin)?.startsAt?.slice(0, 10) ?? ""} />
                <Input name="endsAt" label="Ends" type="date" defaultValue={(item as BannerAdmin)?.endsAt?.slice(0, 10) ?? ""} />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="isActive" defaultChecked={(item as BannerAdmin)?.isActive ?? true} className="h-4 w-4 accent-gold" />
                Active
              </label>
            </>
          ) : null}

          {tab === "testimonials" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="name" label="Customer" defaultValue={(item as TestimonialAdmin)?.name ?? ""} required />
                <Input name="city" label="City" defaultValue={(item as TestimonialAdmin)?.city ?? ""} required />
                <Input name="carName" label="Car (optional)" defaultValue={(item as TestimonialAdmin)?.carName ?? ""} />
                <Input name="order" label="Order" type="number" min={0} defaultValue={(item as TestimonialAdmin)?.order ?? 0} />
              </div>
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">Rating</span>
                <select name="rating" defaultValue={(item as TestimonialAdmin)?.rating ?? 5} className="mt-2 h-10 w-full cursor-pointer rounded-xl border border-line/15 bg-surface-raised/70 pl-3 pr-11 text-sm font-medium text-foreground shadow-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-gold/50 hover:shadow-md focus:border-gold/70 focus:ring-2 focus:ring-gold/25">
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} stars
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">Quote</span>
                <textarea name="quote" rows={4} required defaultValue={(item as TestimonialAdmin)?.quote ?? ""} className="mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm" />
              </label>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="isPublished" defaultChecked={(item as TestimonialAdmin)?.isPublished ?? true} className="h-4 w-4 accent-gold" />
                Published
              </label>
            </>
          ) : null}

          {tab === "faqs" ? (
            <>
              <Input name="question" label="Question" defaultValue={(item as FaqAdmin)?.question ?? ""} required />
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">Answer</span>
                <textarea name="answer" rows={5} required defaultValue={(item as FaqAdmin)?.answer ?? ""} className="mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm" />
              </label>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input name="category" label="Category" defaultValue={(item as FaqAdmin)?.category ?? "General"} />
                <Input name="order" label="Order" type="number" min={0} defaultValue={(item as FaqAdmin)?.order ?? 0} />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="isPublished" defaultChecked={(item as FaqAdmin)?.isPublished ?? true} className="h-4 w-4 accent-gold" />
                Published
              </label>
            </>
          ) : null}

          {tab === "blog" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="title" label="Title" defaultValue={(item as BlogPostAdmin)?.title ?? ""} required />
                <Input name="slug" label="Slug (optional)" defaultValue={(item as BlogPostAdmin)?.slug ?? ""} />
                <Input name="author" label="Author" defaultValue={(item as BlogPostAdmin)?.author ?? "RCB Motors"} required />
                <Input name="category" label="Category" defaultValue={(item as BlogPostAdmin)?.category ?? "Buying Guide"} />
                <Input name="readMinutes" label="Read minutes" type="number" min={1} defaultValue={(item as BlogPostAdmin)?.readMinutes ?? 5} />
                <Input name="publishedAt" label="Publish date" type="date" defaultValue={(item as BlogPostAdmin)?.publishedAt?.slice(0, 10) ?? ""} />
              </div>
              <ImageUpload name="coverImage" initialValue={(item as BlogPostAdmin)?.coverImage ?? ""} label="Cover image" />
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">Excerpt</span>
                <textarea name="excerpt" rows={2} required defaultValue={(item as BlogPostAdmin)?.excerpt ?? ""} className="mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm" />
              </label>
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">Body (Markdown)</span>
                <textarea name="content" rows={10} required defaultValue={(item as BlogPostAdmin)?.content ?? ""} className="mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 font-mono text-xs" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="seoTitle" label="SEO title" defaultValue={(item as BlogPostAdmin)?.seoTitle ?? ""} />
                <Input name="seoDescription" label="SEO description" defaultValue={(item as BlogPostAdmin)?.seoDescription ?? ""} />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="isPublished" defaultChecked={(item as BlogPostAdmin)?.isPublished ?? false} className="h-4 w-4 accent-gold" />
                Published
              </label>
            </>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </Modal>
    );
  })();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Editorial"
        title="Content"
        description="Showrooms, banners, testimonials, FAQs and the journal — all live on the public site."
        actions={
          <Button size="sm" onClick={openNew}>
            <Plus className="h-3.5 w-3.5" />
            New {tab === "blog" ? "post" : tab.replace(/s$/, "")}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setEditing(null);
            }}
            className={cn(
              "rounded-full border px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] transition-colors",
              tab === item.key
                ? "border-gold bg-gold text-[#17130a]"
                : "border-line/15 text-muted hover:border-gold/40 hover:text-gold"
            )}
          >
            {item.label} ({counts[item.key]})
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {tab === "showrooms" ? (
          showrooms.isPending ? (
            <LoadingRows />
          ) : showrooms.data?.length ? (
            <ul className="divide-y divide-line/10">
              {showrooms.data.map((showroom, index) => (
                <li key={showroom.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{showroom.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {showroom.city} · {showroom.phone} · order {showroom.order}
                    </p>
                  </div>
                  <Badge variant={showroom.isActive ? "success" : "muted"}>
                    {showroom.isActive ? "Live" : "Hidden"}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Move up" disabled={index === 0} onClick={() => void move(showrooms.data ?? [], index, -1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Move down" disabled={index === showrooms.data!.length - 1} onClick={() => void move(showrooms.data ?? [], index, 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(showroom)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleteTarget({ key: "showrooms", id: showroom.id, label: showroom.name })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow label="showrooms" />
          )
        ) : null}

        {tab === "banners" ? (
          banners.isPending ? (
            <LoadingRows />
          ) : banners.data?.length ? (
            <ul className="divide-y divide-line/10">
              {banners.data.map((banner) => (
                <li key={banner.id} className="flex flex-wrap items-center gap-3 p-4">
                  {banner.imageUrl ? (
                    <img src={banner.imageUrl} alt="" className="h-12 w-20 rounded-lg border border-line/10 object-cover" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{banner.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {PLACEMENT_LABELS[banner.placement]} · order {banner.order}
                    </p>
                  </div>
                  <Badge variant={banner.isActive ? "success" : "muted"}>
                    {banner.isActive ? "Live" : "Hidden"}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(banner)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleteTarget({ key: "banners", id: banner.id, label: banner.title })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow label="banners" />
          )
        ) : null}

        {tab === "testimonials" ? (
          testimonials.isPending ? (
            <LoadingRows />
          ) : testimonials.data?.length ? (
            <ul className="divide-y divide-line/10">
              {testimonials.data.map((testimonial) => (
                <li key={testimonial.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {testimonial.name} · {testimonial.rating}★
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted">{testimonial.quote}</p>
                  </div>
                  <Badge variant={testimonial.isPublished ? "success" : "muted"}>
                    {testimonial.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(testimonial)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() =>
                        setDeleteTarget({
                          key: "testimonials",
                          id: testimonial.id,
                          label: testimonial.name
                        })
                      }>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow label="testimonials" />
          )
        ) : null}

        {tab === "faqs" ? (
          faqs.isPending ? (
            <LoadingRows />
          ) : faqs.data?.length ? (
            <ul className="divide-y divide-line/10">
              {faqs.data.map((faq) => (
                <li key={faq.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{faq.question}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted">{faq.answer}</p>
                  </div>
                  <Badge variant={faq.isPublished ? "success" : "muted"}>
                    {faq.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(faq)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleteTarget({ key: "faqs", id: faq.id, label: faq.question })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow label="FAQs" />
          )
        ) : null}

        {tab === "blog" ? (
          posts.isPending ? (
            <LoadingRows />
          ) : posts.data?.length ? (
            <ul className="divide-y divide-line/10">
              {posts.data.map((post) => (
                <li key={post.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{post.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {post.author} · {post.category}
                      {post.publishedAt ? ` · ${formatDate(post.publishedAt)}` : " · unscheduled"}
                    </p>
                  </div>
                  <Badge variant={post.isPublished ? "success" : "muted"}>
                    {post.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(post)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setDeleteTarget({ key: "blog", id: post.id, label: post.title })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyRow label="journal posts" />
          )
        ) : null}
      </Card>

      {editor}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete this item?"
        description={
          deleteTarget
            ? `"${deleteTarget.label}" will be permanently deleted.`
            : undefined
        }
        busy={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
