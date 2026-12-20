import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  googleSyncResponseSchema,
  reviewAdminSchema,
  siteSettingsSchema,
  successSchema,
  type ReviewAdmin,
  type SiteSettings
} from "@rcbmotors/shared";
import { z } from "zod";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ConfirmDeleteDialog } from "../../components/admin/ConfirmDeleteDialog";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../features/auth/useAuth";
import { apiDelete, apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage } from "../../lib/errors";

const reviewsSchema = z.array(reviewAdminSchema);

interface ReviewDraft {
  authorName: string;
  rating: number;
  text: string;
  reviewDate: string;
  visible: boolean;
  position: number;
}

const textareaClass =
  "mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          aria-hidden="true"
          className={
            index < rating
              ? "h-3.5 w-3.5 fill-gold text-gold"
              : "h-3.5 w-3.5 text-muted"
          }
        />
      ))}
    </span>
  );
}

export function AdminReviews() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isOwner = user?.role === "OWNER";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReviewAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const reviews = useQuery({
    queryKey: ["admin", "reviews"],
    queryFn: ({ signal }) => apiGet("/admin/reviews", reviewsSchema, signal)
  });
  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: ({ signal }) => apiGet("/admin/settings", siteSettingsSchema, signal)
  });

  useEffect(() => {
    if (settings.data) setSettingsDraft(settings.data);
  }, [settings.data]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const startNew = () => {
    setCreating(true);
    setEditingId(null);
    setDraft({
      authorName: "",
      rating: 5,
      text: "",
      reviewDate: "",
      visible: true,
      position: reviews.data?.length ?? 0
    });
  };

  const startEdit = (review: ReviewAdmin) => {
    setCreating(false);
    setEditingId(review.id);
    setDraft({
      authorName: review.authorName,
      rating: review.rating,
      text: review.text,
      reviewDate: review.reviewDate,
      visible: review.visible,
      position: review.position
    });
  };

  const move = async (index: number, direction: -1 | 1) => {
    const items = reviews.data ?? [];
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
        "/admin/reviews/reorder",
        { ids: next.map((item) => item.id) },
        successSchema
      );
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The order could not be saved."));
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const review = deleteTarget;
    setDeleting(true);
    try {
      await apiDelete(`/admin/reviews/${review.id}`, successSchema);
      toast.success("Deleted");
      setDeleteTarget(null);
      setDraft(null);
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The review could not be deleted."));
    } finally {
      setDeleting(false);
    }
  };

  const saveReview = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const payload = {
        authorName: draft.authorName.trim(),
        rating: draft.rating,
        text: draft.text.trim(),
        reviewDate: draft.reviewDate.trim(),
        visible: draft.visible,
        position: draft.position
      };
      if (creating) {
        await apiPost("/admin/reviews", payload, reviewAdminSchema);
      } else if (editingId) {
        await apiPatch(`/admin/reviews/${editingId}`, payload, reviewAdminSchema);
      }
      toast.success("Review saved");
      setDraft(null);
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The review could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const updated = await apiPatch(
        "/admin/settings",
        {
          googleReviewsUrl: settingsDraft.googleReviewsUrl,
          googleWriteReviewUrl: settingsDraft.googleWriteReviewUrl,
          googleRating: settingsDraft.googleRating,
          googleReviewCount: settingsDraft.googleReviewCount,
          showReviews: settingsDraft.showReviews
        },
        siteSettingsSchema
      );
      setSettingsDraft(updated);
      toast.success("Review settings saved");
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "Review settings could not be saved."));
    } finally {
      setSavingSettings(false);
    }
  };

  const syncFromGoogle = async () => {
    setSyncing(true);
    try {
      const result = await apiPost(
        "/admin/reviews/sync-google",
        {},
        googleSyncResponseSchema
      );
      if (result.cached) {
        toast.success("Google reviews were synced within the last 24 hours. Showing the cached result.");
      } else {
        toast.success(
          `Synced ${result.synced} review${result.synced === 1 ? "" : "s"} from Google.`
        );
      }
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "Google sync failed."));
    } finally {
      setSyncing(false);
    }
  };

  const updateDraft = (patch: Partial<ReviewDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const settingsDirty =
    Boolean(settings.data) &&
    settingsDraft !== null &&
    JSON.stringify({
      googleReviewsUrl: settingsDraft.googleReviewsUrl,
      googleWriteReviewUrl: settingsDraft.googleWriteReviewUrl,
      googleRating: settingsDraft.googleRating,
      googleReviewCount: settingsDraft.googleReviewCount,
      showReviews: settingsDraft.showReviews
    }) !==
      JSON.stringify({
        googleReviewsUrl: settings.data?.googleReviewsUrl,
        googleWriteReviewUrl: settings.data?.googleWriteReviewUrl,
        googleRating: settings.data?.googleRating,
        googleReviewCount: settings.data?.googleReviewCount,
        showReviews: settings.data?.showReviews
      });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Reviews"
        title="Reviews"
        description="Manual reviews and reviews synced from Google. Hidden reviews and a hidden reviews block never appear on the public site."
        actions={
          <Button size="sm" onClick={startNew}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add review
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <p className="eyebrow">Google</p>
          <h3 className="mt-1 font-serif text-2xl">Google settings</h3>
          {settingsDraft ? (
            <div className="mt-4 space-y-4">
              <Input
                label="Google reviews URL"
                value={settingsDraft.googleReviewsUrl}
                onChange={(event) =>
                  setSettingsDraft({ ...settingsDraft, googleReviewsUrl: event.target.value })
                }
                placeholder="https://…"
              />
              <Input
                label="Write a review URL"
                value={settingsDraft.googleWriteReviewUrl}
                onChange={(event) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    googleWriteReviewUrl: event.target.value
                  })
                }
                placeholder="https://…"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Google rating (0–5)"
                  type="number"
                  min={0}
                  max={5}
                  step="0.1"
                  value={settingsDraft.googleRating ?? ""}
                  onChange={(event) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      googleRating:
                        event.target.value === "" ? null : Number(event.target.value)
                    })
                  }
                />
                <Input
                  label="Google review count"
                  type="number"
                  min={0}
                  value={settingsDraft.googleReviewCount ?? ""}
                  onChange={(event) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      googleReviewCount:
                        event.target.value === "" ? null : Number(event.target.value)
                    })
                  }
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  checked={settingsDraft.showReviews}
                  onChange={(event) =>
                    setSettingsDraft({ ...settingsDraft, showReviews: event.target.checked })
                  }
                  className="h-4 w-4 accent-[rgb(var(--gold))]"
                />
                Show reviews on the public site
              </label>
              <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line/15 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
                <p className="flex items-center gap-2 px-1 text-xs" aria-live="polite">
                  {savingSettings ? (
                    <span className="text-muted">Saving…</span>
                  ) : settingsDirty ? (
                    <>
                      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-gold" />
                      <span className="font-semibold text-gold">Unsaved changes</span>
                    </>
                  ) : (
                    <span className="text-muted">All changes saved</span>
                  )}
                </p>
                <Button onClick={() => void saveSettings()} disabled={savingSettings || !settingsDirty}>
                  {savingSettings ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  {savingSettings ? "Saving…" : "Save review settings"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Loading review settings…</p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <p className="eyebrow">Sync</p>
          <h3 className="mt-1 font-serif text-2xl">Sync from Google</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Uses the official Google Places API. Google returns only a few reviews (up to
            five) at a time, so add any others manually. Syncing is cached for 24 hours and
            needs GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID in the server environment.
          </p>
          {isOwner ? (
            <div className="mt-4">
              <Button onClick={() => void syncFromGoogle()} disabled={syncing}>
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                {syncing ? "Syncing…" : "Sync from Google"}
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">
              Only the owner can sync reviews from Google.
            </p>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        {reviews.isPending ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3.5 w-48 max-w-full" />
                <Skeleton className="h-3 w-full max-w-md" />
              </div>
            ))}
            <span className="sr-only">Loading reviews…</span>
          </div>
        ) : reviews.isError ? (
          <p className="p-6 text-sm text-muted" role="alert">
            Reviews could not be loaded.
          </p>
        ) : reviews.data?.length ? (
          <ul className="divide-y divide-line/10">
            {reviews.data.map((review, index) => (
              <li key={review.id} className="flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {review.authorName} <Stars rating={review.rating} />
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{review.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    {review.reviewDate || "No date"} · order {review.position}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex gap-2">
                    <Badge variant={review.source === "GOOGLE" ? "gold" : "outline"}>
                      {review.source === "GOOGLE" ? "Google" : "Manual"}
                    </Badge>
                    <Badge variant={review.visible ? "success" : "muted"}>
                      {review.visible ? "Visible" : "Hidden"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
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
                      disabled={index === reviews.data!.length - 1}
                      onClick={() => void move(index, 1)}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit review by ${review.authorName}`}
                      onClick={() => startEdit(review)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    {isOwner ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete review by ${review.authorName}`}
                        onClick={() => setDeleteTarget(review)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-sm text-muted">
            No reviews yet. Add one manually or sync from Google.
          </p>
        )}
      </Card>

      <Modal
        open={draft !== null}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
        title={creating ? "Add review" : "Edit review"}
        className="max-w-xl"
      >
        {draft ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Author name"
                value={draft.authorName}
                onChange={(event) => updateDraft({ authorName: event.target.value })}
                required
              />
              <Input
                label="Date text"
                value={draft.reviewDate}
                onChange={(event) => updateDraft({ reviewDate: event.target.value })}
                placeholder='e.g. "2 months ago"'
                hint="Free text, exactly as it should appear."
              />
              <label className="block text-sm">
                <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
                  Rating
                </span>
                <select
                  value={draft.rating}
                  onChange={(event) => updateDraft({ rating: Number(event.target.value) })}
                  className="mt-2 h-10 w-full cursor-pointer rounded-xl border border-line/15 bg-surface-raised/70 pl-3 pr-11 text-sm font-medium text-foreground outline-none focus:border-gold/70 focus:ring-2 focus:ring-gold/25"
                >
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} stars
                    </option>
                  ))}
                </select>
              </label>
              <Input
                label="Order"
                type="number"
                min={0}
                value={draft.position}
                onChange={(event) => updateDraft({ position: Number(event.target.value) || 0 })}
              />
            </div>
            <label className="block text-sm">
              <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
                Review text
              </span>
              <textarea
                rows={4}
                value={draft.text}
                onChange={(event) => updateDraft({ text: event.target.value })}
                className={textareaClass}
                required
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={draft.visible}
                onChange={(event) => updateDraft({ visible: event.target.checked })}
                className="h-4 w-4 accent-[rgb(var(--gold))]"
              />
              Visible on the public site
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button onClick={() => void saveReview()} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {saving ? "Saving…" : "Save review"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete this review?"
        description={
          deleteTarget
            ? `The review by ${deleteTarget.authorName} will be permanently deleted.`
            : undefined
        }
        busy={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
