import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  founderAdminSchema,
  successSchema,
  type FounderAdmin,
  type StatItem
} from "@rcbmotors/shared";
import { z } from "zod";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ConfirmDeleteDialog } from "../../components/admin/ConfirmDeleteDialog";
import { ImageUploadField } from "../../components/admin/ImageUploadField";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { apiDelete, apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage } from "../../lib/errors";

const foundersSchema = z.array(founderAdminSchema);

interface FounderDraft {
  name: string;
  role: string;
  tagline: string;
  headline: string;
  bio: string[];
  stats: StatItem[];
  quote: string;
  quoteAttribution: string;
  phone: string;
  photoUrl: string;
  position: number;
  active: boolean;
}

const blankDraft = (): FounderDraft => ({
  name: "",
  role: "",
  tagline: "",
  headline: "",
  bio: [""],
  stats: [],
  quote: "",
  quoteAttribution: "",
  phone: "",
  photoUrl: "",
  position: 0,
  active: true
});

function draftFrom(founder: FounderAdmin): FounderDraft {
  return {
    name: founder.name,
    role: founder.role,
    tagline: founder.tagline,
    headline: founder.headline,
    bio: founder.bio.length > 0 ? [...founder.bio] : [""],
    stats: founder.stats.map((stat) => ({ ...stat })),
    quote: founder.quote,
    quoteAttribution: founder.quoteAttribution,
    phone: founder.phone ?? "",
    photoUrl: founder.photoUrl ?? "",
    position: founder.position,
    active: founder.active
  };
}

const textareaClass =
  "mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm";

function FieldLabel({ children }: { children: string }) {
  return (
    <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
      {children}
    </span>
  );
}

export function AdminFounders() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<FounderDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FounderAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);

  const founders = useQuery({
    queryKey: ["admin", "founders"],
    queryFn: ({ signal }) => apiGet("/admin/founders", foundersSchema, signal)
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "founders"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const startEdit = (founder: FounderAdmin) => {
    setCreating(false);
    setEditingId(founder.id);
    setDraft(draftFrom(founder));
  };

  const startNew = () => {
    setCreating(true);
    setEditingId(null);
    setDraft({ ...blankDraft(), position: founders.data?.length ?? 0 });
  };

  const cancelEdit = () => {
    setCreating(false);
    setEditingId(null);
    setDraft(null);
  };

  const move = async (index: number, direction: -1 | 1) => {
    const items = founders.data ?? [];
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const first = next[index];
    const second = next[target];
    if (!first || !second) return;
    next[index] = second;
    next[target] = first;
    try {
      await apiPatch(
        "/admin/founders/reorder",
        { ids: next.map((item) => item.id) },
        successSchema
      );
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The order could not be saved."));
    }
  };

  const toggleActive = async (founder: FounderAdmin) => {
    try {
      await apiPatch(
        `/admin/founders/${founder.id}`,
        { active: !founder.active },
        founderAdminSchema
      );
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The founder could not be updated."));
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const founder = deleteTarget;
    setDeleting(true);
    try {
      await apiDelete(`/admin/founders/${founder.id}`, successSchema);
      toast.success("Deleted");
      setDeleteTarget(null);
      if (editingId === founder.id) cancelEdit();
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The founder could not be deleted."));
    } finally {
      setDeleting(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        role: draft.role.trim(),
        tagline: draft.tagline,
        headline: draft.headline,
        bio: draft.bio.map((paragraph) => paragraph.trim()).filter(Boolean),
        stats: draft.stats
          .map((stat) => ({ value: stat.value.trim(), label: stat.label.trim() }))
          .filter((stat) => stat.value || stat.label),
        quote: draft.quote,
        quoteAttribution: draft.quoteAttribution,
        phone: draft.phone.trim() ? draft.phone.trim() : null,
        photoUrl: draft.photoUrl.trim() ? draft.photoUrl.trim() : null,
        position: draft.position,
        active: draft.active
      };
      if (creating) {
        await apiPost("/admin/founders", payload, founderAdminSchema);
      } else if (editingId) {
        await apiPatch(`/admin/founders/${editingId}`, payload, founderAdminSchema);
      }
      toast.success("Founder saved");
      cancelEdit();
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The founder could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (patch: Partial<FounderDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="People"
        title="Founders"
        description="Founder profiles shown on the team page. Empty fields stay hidden on the public site."
        actions={
          <Button size="sm" onClick={startNew}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New founder
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            {founders.isPending ? (
              <div className="space-y-3 p-5" aria-busy="true">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-40 max-w-full" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <Skeleton className="hidden h-6 w-14 rounded-full sm:block" />
                  </div>
                ))}
                <span className="sr-only">Loading founders…</span>
              </div>
            ) : founders.isError ? (
              <p className="p-6 text-sm text-muted" role="alert">
                Founders could not be loaded.
              </p>
            ) : founders.data?.length ? (
              <ul className="divide-y divide-line/10">
                {founders.data.map((founder, index) => (
                  <li key={founder.id} className="flex flex-wrap items-center gap-3 p-4">
                    {founder.photoUrl ? (
                      <img
                        src={founder.photoUrl}
                        alt=""
                        className="h-12 w-12 rounded-full border border-line/15 object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="grid h-12 w-12 place-items-center rounded-full border border-line/15 bg-surface-raised font-serif text-lg text-muted"
                      >
                        {founder.name.slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{founder.name}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {founder.role} · position {founder.position}
                      </p>
                    </div>
                    <Badge variant={founder.active ? "success" : "muted"}>
                      {founder.active ? "Live" : "Hidden"}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Show or hide ${founder.name}`}
                        title={founder.active ? "Hide from public site" : "Show on public site"}
                        onClick={() => void toggleActive(founder)}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Move up"
                        disabled={index === 0}
                        onClick={() => void move(index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Move down"
                        disabled={index === founders.data!.length - 1}
                        onClick={() => void move(index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${founder.name}`}
                        onClick={() => startEdit(founder)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${founder.name}`}
                        onClick={() => setDeleteTarget(founder)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-6 text-sm text-muted">No founders yet. Use “New founder” to add one.</p>
            )}
          </Card>

          {draft ? (
            <Card className="p-5 sm:p-6">
              <h3 className="font-serif text-2xl">
                {creating ? "New founder" : "Edit founder"}
              </h3>
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Name"
                    value={draft.name}
                    onChange={(event) => updateDraft({ name: event.target.value })}
                    required
                  />
                  <Input
                    label="Role"
                    value={draft.role}
                    onChange={(event) => updateDraft({ role: event.target.value })}
                    placeholder="Founder & Entrepreneur"
                    required
                  />
                  <Input
                    label="Tagline"
                    value={draft.tagline}
                    onChange={(event) => updateDraft({ tagline: event.target.value })}
                  />
                  <Input
                    label="Phone (shown on founders page)"
                    type="tel"
                    autoComplete="tel"
                    value={draft.phone}
                    onChange={(event) => updateDraft({ phone: event.target.value })}
                    placeholder="+91 95555 55632"
                  />
                  <Input
                    label="Headline"
                    value={draft.headline}
                    onChange={(event) => updateDraft({ headline: event.target.value })}
                  />
                  <Input
                    label="Position"
                    type="number"
                    min={0}
                    value={draft.position}
                    onChange={(event) =>
                      updateDraft({ position: Number(event.target.value) || 0 })
                    }
                  />
                </div>

                <ImageUploadField
                  label="Photo"
                  value={draft.photoUrl}
                  onChange={(value) => updateDraft({ photoUrl: value })}
                  hint="Uploaded through the image pipeline. Leave empty to hide the photo."
                />

                <div>
                  <FieldLabel>Bio paragraphs</FieldLabel>
                  <div className="mt-2 space-y-2">
                    {draft.bio.map((paragraph, index) => (
                      <div key={index} className="flex items-start gap-2">
                        <textarea
                          aria-label={`Bio paragraph ${index + 1}`}
                          rows={3}
                          value={paragraph}
                          onChange={(event) =>
                            updateDraft({
                              bio: draft.bio.map((item, itemIndex) =>
                                itemIndex === index ? event.target.value : item
                              )
                            })
                          }
                          className={textareaClass}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove paragraph"
                          onClick={() =>
                            updateDraft({ bio: draft.bio.filter((_, i) => i !== index) })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => updateDraft({ bio: [...draft.bio, ""] })}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add paragraph
                  </Button>
                </div>

                <div>
                  <FieldLabel>Stats</FieldLabel>
                  <div className="mt-2 space-y-2">
                    {draft.stats.map((stat, index) => (
                      <div key={index} className="flex flex-wrap items-end gap-2">
                        <Input
                          label="Value"
                          value={stat.value}
                          onChange={(event) =>
                            updateDraft({
                              stats: draft.stats.map((item, i) =>
                                i === index ? { ...item, value: event.target.value } : item
                              )
                            })
                          }
                          wrapperClassName="w-28"
                        />
                        <Input
                          label="Label"
                          value={stat.label}
                          onChange={(event) =>
                            updateDraft({
                              stats: draft.stats.map((item, i) =>
                                i === index ? { ...item, label: event.target.value } : item
                              )
                            })
                          }
                          wrapperClassName="flex-1 min-w-[10rem]"
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Remove stat"
                          onClick={() =>
                            updateDraft({ stats: draft.stats.filter((_, i) => i !== index) })
                          }
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => updateDraft({ stats: [...draft.stats, { value: "", label: "" }] })}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add stat
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm">
                    <FieldLabel>Quote</FieldLabel>
                    <textarea
                      rows={2}
                      value={draft.quote}
                      onChange={(event) => updateDraft({ quote: event.target.value })}
                      className={textareaClass}
                    />
                  </label>
                  <Input
                    label="Quote attribution"
                    value={draft.quoteAttribution}
                    onChange={(event) => updateDraft({ quoteAttribution: event.target.value })}
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-muted">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(event) => updateDraft({ active: event.target.checked })}
                    className="h-4 w-4 accent-[rgb(var(--gold))]"
                  />
                  Active on the public site
                </label>

                <div className="flex justify-end gap-3 pt-2">
                  <Button variant="secondary" onClick={cancelEdit}>
                    Cancel
                  </Button>
                  <Button onClick={() => void save()} disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    {saving ? "Saving…" : "Save founder"}
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <div>
          <Card className="p-6 lg:sticky lg:top-24">
            <p className="eyebrow">Live preview</p>
            {draft ? (
              <div className="mt-4 space-y-4">
                {draft.photoUrl ? (
                  <img
                    src={draft.photoUrl}
                    alt={draft.name || "Founder photo"}
                    className="aspect-[4/3] w-full rounded-2xl border border-line/10 object-cover"
                  />
                ) : null}
                <div>
                  <h3 className="font-serif text-3xl">{draft.name || "Founder name"}</h3>
                  {draft.role ? <p className="mt-1 text-sm text-gold">{draft.role}</p> : null}
                  {draft.tagline ? (
                    <p className="mt-2 text-sm italic text-muted">{draft.tagline}</p>
                  ) : null}
                  {draft.phone ? (
                    <p className="mt-2 text-sm tabular-nums text-muted">{draft.phone}</p>
                  ) : null}
                  {draft.headline ? (
                    <p className="mt-3 font-serif text-xl">{draft.headline}</p>
                  ) : null}
                </div>
                {draft.bio.filter(Boolean).map((paragraph, index) => (
                  <p key={index} className="text-sm leading-relaxed text-muted">
                    {paragraph}
                  </p>
                ))}
                {draft.stats.some((stat) => stat.value || stat.label) ? (
                  <div className="grid grid-cols-2 gap-3">
                    {draft.stats
                      .filter((stat) => stat.value || stat.label)
                      .map((stat, index) => (
                        <div
                          key={index}
                          className="rounded-xl border border-line/10 bg-surface-raised/40 p-3 text-center"
                        >
                          <p className="font-serif text-2xl text-gold">{stat.value}</p>
                          <p className="mt-1 text-xs text-muted">{stat.label}</p>
                        </div>
                      ))}
                  </div>
                ) : null}
                {draft.quote ? (
                  <blockquote className="border-l-2 border-gold pl-4">
                    <p className="font-serif text-lg italic">“{draft.quote}”</p>
                    {draft.quoteAttribution ? (
                      <cite className="mt-1 block text-xs not-italic text-muted">
                        {draft.quoteAttribution}
                      </cite>
                    ) : null}
                  </blockquote>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Select a founder to edit, or add a new one. The preview updates as you type.
              </p>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete this founder?"
        description={
          deleteTarget ? `${deleteTarget.name} will be permanently deleted.` : undefined
        }
        busy={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
