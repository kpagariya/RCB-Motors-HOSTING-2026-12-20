import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  siteContentSchema,
  type AboutContent,
  type PromiseItem,
  type PrincipleItem,
  type StatItem
} from "@rcbmotors/shared";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ImageUploadField } from "../../components/admin/ImageUploadField";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { apiGet, apiPatch } from "../../lib/api";
import { errorMessage } from "../../lib/errors";

const textareaClass =
  "mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h3 className="font-serif text-2xl">{title}</h3>
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  );
}

function RowButtons({
  onMove,
  onRemove,
  disableUp,
  disableDown,
  label
}: {
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  disableUp: boolean;
  disableDown: boolean;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} up`}
        disabled={disableUp}
        onClick={() => onMove(-1)}
      >
        <ArrowUp className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Move ${label} down`}
        disabled={disableDown}
        onClick={() => onMove(1)}
      >
        <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={onRemove}>
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

function moved<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  const first = next[index];
  const second = next[target];
  if (first === undefined || second === undefined) return items;
  next[index] = second;
  next[target] = first;
  return next;
}

export function AdminAbout() {
  const queryClient = useQueryClient();
  const [about, setAbout] = useState<AboutContent | null>(null);
  const [saving, setSaving] = useState(false);

  const siteContent = useQuery({
    queryKey: ["admin", "site-content"],
    queryFn: ({ signal }) => apiGet("/admin/site-content", siteContentSchema, signal)
  });

  useEffect(() => {
    if (siteContent.data) setAbout(siteContent.data.about);
  }, [siteContent.data]);

  if (siteContent.isPending || !about) {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Content" title="About content" />
        <Card className="space-y-3 p-6" role={siteContent.isError ? "alert" : undefined} aria-busy={!siteContent.isError}>
          {siteContent.isError ? (
            <p className="text-sm text-muted">About content could not be loaded.</p>
          ) : (
            <>
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-24 w-full rounded-2xl" />
              ))}
              <span className="sr-only">Loading about content…</span>
            </>
          )}
        </Card>
      </div>
    );
  }

  const set = (patch: Partial<AboutContent>) => setAbout({ ...about, ...patch });

  const aboutDirty =
    Boolean(siteContent.data) &&
    JSON.stringify(about) !== JSON.stringify(siteContent.data?.about);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await apiPatch("/admin/site-content", { about }, siteContentSchema);
      setAbout(updated.about);
      void queryClient.invalidateQueries({ queryKey: ["admin", "site-content"] });
      void queryClient.invalidateQueries({ queryKey: ["public"] });
      toast.success("About content saved");
    } catch (error) {
      toast.error(errorMessage(error, "About content could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const titleDescriptionRows = (
    label: string,
    items: Array<PromiseItem | PrincipleItem>,
    onChange: (items: Array<PromiseItem | PrincipleItem>) => void,
    addLabel: string
  ) => (
    <div>
      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
        {label}
      </p>
      <div className="mt-2 space-y-2">
        {items.map((item, index) => (
          <div
            key={index}
            className="grid items-end gap-2 rounded-xl border border-line/10 bg-surface-raised/30 p-3 sm:grid-cols-[1fr_1.4fr_auto]"
          >
            <Input
              label={index === 0 ? "Title" : undefined}
              aria-label={`${label} title ${index + 1}`}
              value={item.title}
              onChange={(event) =>
                onChange(
                  items.map((row, i) => (i === index ? { ...row, title: event.target.value } : row))
                )
              }
            />
            <Input
              label={index === 0 ? "Description" : undefined}
              aria-label={`${label} description ${index + 1}`}
              value={item.description}
              onChange={(event) =>
                onChange(
                  items.map((row, i) =>
                    i === index ? { ...row, description: event.target.value } : row
                  )
                )
              }
            />
            <RowButtons
              label={`${label} ${index + 1}`}
              disableUp={index === 0}
              disableDown={index === items.length - 1}
              onMove={(direction) => onChange(moved(items, index, direction))}
              onRemove={() => onChange(items.filter((_, i) => i !== index))}
            />
          </div>
        ))}
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={() => onChange([...items, { title: "", description: "" }])}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {addLabel}
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Content"
        title="About content"
        description="Every word on the about page. Empty optional blocks stay hidden on the public site."
        actions={
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving…" : "Save about content"}
          </Button>
        }
      />

      <Section title="Hero">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Hero title"
            value={about.heroTitle}
            onChange={(event) => set({ heroTitle: event.target.value })}
          />
        </div>
        <label className="block text-sm">
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Hero intro
          </span>
          <textarea
            rows={3}
            value={about.heroIntro}
            onChange={(event) => set({ heroIntro: event.target.value })}
            className={textareaClass}
          />
        </label>
        <ImageUploadField
          label="Hero image"
          value={about.heroImageUrl}
          onChange={(value) => set({ heroImageUrl: value })}
          hint="Fills the About page hero. Leave empty to fall back to the About banner, then the default photograph."
        />
      </Section>

      <Section title="Our promise">
        <Input
          label="Promise title"
          value={about.promiseTitle}
          onChange={(event) => set({ promiseTitle: event.target.value })}
        />
        {titleDescriptionRows("Promises", about.promises, (items) =>
          set({ promises: items as PromiseItem[] }), "Add promise")}
        <label className="block text-sm">
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Promise closing
          </span>
          <textarea
            rows={3}
            value={about.promiseClosing}
            onChange={(event) => set({ promiseClosing: event.target.value })}
            className={textareaClass}
          />
        </label>
      </Section>

      <Section title="Our story">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Story paragraphs
          </p>
          <div className="mt-2 space-y-2">
            {about.storyParagraphs.map((paragraph, index) => (
              <div key={index} className="flex items-start gap-2">
                <textarea
                  aria-label={`Story paragraph ${index + 1}`}
                  rows={3}
                  value={paragraph}
                  onChange={(event) =>
                    set({
                      storyParagraphs: about.storyParagraphs.map((row, i) =>
                        i === index ? event.target.value : row
                      )
                    })
                  }
                  className={textareaClass}
                />
                <RowButtons
                  label={`story paragraph ${index + 1}`}
                  disableUp={index === 0}
                  disableDown={index === about.storyParagraphs.length - 1}
                  onMove={(direction) =>
                    set({ storyParagraphs: moved(about.storyParagraphs, index, direction) })
                  }
                  onRemove={() =>
                    set({ storyParagraphs: about.storyParagraphs.filter((_, i) => i !== index) })
                  }
                />
              </div>
            ))}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => set({ storyParagraphs: [...about.storyParagraphs, ""] })}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add paragraph
          </Button>
        </div>
        <Input
          label="Story belief"
          value={about.storyBelief}
          onChange={(event) => set({ storyBelief: event.target.value })}
        />
        {titleDescriptionRows("Principles", about.principles, (items) =>
          set({ principles: items as PrincipleItem[] }), "Add principle")}
      </Section>

      <Section title="Stats">
        <p className="text-xs text-muted">
          Optional. When this list is empty, the stats block is hidden on the public site.
        </p>
        <div className="space-y-2">
          {about.stats.map((stat, index) => (
            <div
              key={index}
              className="grid items-end gap-2 rounded-xl border border-line/10 bg-surface-raised/30 p-3 sm:grid-cols-[10rem_1fr_auto]"
            >
              <Input
                label={index === 0 ? "Value" : undefined}
                aria-label={`Stat value ${index + 1}`}
                value={stat.value}
                onChange={(event) =>
                  set({
                    stats: about.stats.map((row: StatItem, i: number) =>
                      i === index ? { ...row, value: event.target.value } : row
                    )
                  })
                }
              />
              <Input
                label={index === 0 ? "Label" : undefined}
                aria-label={`Stat label ${index + 1}`}
                value={stat.label}
                onChange={(event) =>
                  set({
                    stats: about.stats.map((row: StatItem, i: number) =>
                      i === index ? { ...row, label: event.target.value } : row
                    )
                  })
                }
              />
              <RowButtons
                label={`stat ${index + 1}`}
                disableUp={index === 0}
                disableDown={index === about.stats.length - 1}
                onMove={(direction) => set({ stats: moved(about.stats, index, direction) })}
                onRemove={() => set({ stats: about.stats.filter((_, i) => i !== index) })}
              />
            </div>
          ))}
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => set({ stats: [...about.stats, { value: "", label: "" }] })}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add stat
        </Button>
      </Section>

      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line/15 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
        <p className="flex items-center gap-2 px-1 text-xs" aria-live="polite">
          {saving ? (
            <span className="text-muted">Saving…</span>
          ) : aboutDirty ? (
            <>
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-gold" />
              <span className="font-semibold text-gold">Unsaved changes</span>
            </>
          ) : (
            <span className="text-muted">All changes saved</span>
          )}
        </p>
        <Button onClick={() => void save()} disabled={saving || !aboutDirty}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {saving ? "Saving…" : "Save about content"}
        </Button>
      </div>
    </div>
  );
}
