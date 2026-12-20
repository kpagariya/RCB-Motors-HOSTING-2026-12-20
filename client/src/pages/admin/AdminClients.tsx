import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  clientAdminSchema,
  siteContentSchema,
  successSchema,
  type ClientAdmin,
  type ClientsContent
} from "@rcbmotors/shared";
import { z } from "zod";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { ConfirmDeleteDialog } from "../../components/admin/ConfirmDeleteDialog";
import { ImageUploadField } from "../../components/admin/ImageUploadField";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../features/auth/useAuth";
import { apiDelete, apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage } from "../../lib/errors";

const clientsSchema = z.array(clientAdminSchema);

interface ClientDraft {
  name: string;
  logoUrl: string;
  position: number;
  active: boolean;
}

const textareaClass =
  "mt-2 w-full rounded-xl border border-line/15 bg-surface-raised/70 px-4 py-3 text-sm";

export function AdminClients() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canDelete = user?.role === "OWNER";
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<ClientDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClientAdmin | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [clientsText, setClientsText] = useState<ClientsContent | null>(null);
  const [savingText, setSavingText] = useState(false);

  const clients = useQuery({
    queryKey: ["admin", "clients"],
    queryFn: ({ signal }) => apiGet("/admin/clients", clientsSchema, signal)
  });
  const siteContent = useQuery({
    queryKey: ["admin", "site-content"],
    queryFn: ({ signal }) => apiGet("/admin/site-content", siteContentSchema, signal)
  });

  useEffect(() => {
    if (siteContent.data) setClientsText(siteContent.data.clients);
  }, [siteContent.data]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "clients"] });
    void queryClient.invalidateQueries({ queryKey: ["admin", "site-content"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const startNew = () => {
    setCreating(true);
    setEditingId(null);
    setDraft({
      name: "",
      logoUrl: "",
      position: clients.data?.length ?? 0,
      active: false
    });
  };

  const startEdit = (client: ClientAdmin) => {
    setCreating(false);
    setEditingId(client.id);
    setDraft({
      name: client.name,
      logoUrl: client.logoUrl ?? "",
      position: client.position,
      active: client.active
    });
  };

  const move = async (index: number, direction: -1 | 1) => {
    const items = clients.data ?? [];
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
        "/admin/clients/reorder",
        { ids: next.map((item) => item.id) },
        successSchema
      );
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The order could not be saved."));
    }
  };

  const toggleActive = async (client: ClientAdmin) => {
    try {
      await apiPatch(
        `/admin/clients/${client.id}`,
        { active: !client.active },
        clientAdminSchema
      );
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The client could not be updated."));
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const client = deleteTarget;
    setDeleting(true);
    try {
      await apiDelete(`/admin/clients/${client.id}`, successSchema);
      toast.success("Deleted");
      setDeleteTarget(null);
      setDraft(null);
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The client could not be deleted."));
    } finally {
      setDeleting(false);
    }
  };

  const saveClient = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        logoUrl: draft.logoUrl.trim() ? draft.logoUrl.trim() : null,
        position: draft.position,
        active: draft.active
      };
      if (creating) {
        await apiPost("/admin/clients", payload, clientAdminSchema);
      } else if (editingId) {
        await apiPatch(`/admin/clients/${editingId}`, payload, clientAdminSchema);
      }
      toast.success("Client saved");
      setDraft(null);
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The client could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const saveClientsText = async () => {
    if (!clientsText) return;
    setSavingText(true);
    try {
      await apiPatch("/admin/site-content", { clients: clientsText }, siteContentSchema);
      toast.success("Clients page text saved");
      invalidate();
    } catch (error) {
      toast.error(errorMessage(error, "The clients page text could not be saved."));
    } finally {
      setSavingText(false);
    }
  };

  const updateDraft = (patch: Partial<ClientDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const clientsTextDirty =
    Boolean(siteContent.data) &&
    clientsText !== null &&
    JSON.stringify(clientsText) !== JSON.stringify(siteContent.data?.clients);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="People"
        title="Clients"
        description="Seeded clients already show typographic wordmark images on the public /clients page. Upload an official logo to replace one, toggle a client live or hidden, and reorder with the arrows. Only clients marked live (active) are shown on the public site."
        actions={
          <Button size="sm" onClick={startNew}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New client
          </Button>
        }
      />

      {clients.isPending ? (
        <Card className="p-6" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-40 w-full rounded-2xl" />
            ))}
          </div>
          <span className="sr-only">Loading clients…</span>
        </Card>
      ) : clients.isError ? (
        <Card className="p-6 text-sm text-muted" role="alert">
          Clients could not be loaded.
        </Card>
      ) : clients.data?.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {clients.data.map((client, index) => (
            <Card key={client.id} className="flex flex-col p-5">
              <div className="flex h-24 items-center justify-center rounded-xl border border-line/10 bg-surface-raised/50 px-4">
                {client.logoUrl ? (
                  <img
                    src={client.logoUrl}
                    alt={`${client.name} logo`}
                    className="max-h-16 w-auto object-contain"
                  />
                ) : (
                  <span className="text-center font-serif text-lg text-muted">
                    {client.name}
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{client.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {client.logoUrl ? "Logo uploaded" : "No logo yet"} · order {client.position}
                  </p>
                </div>
                <Badge variant={client.active ? "success" : "muted"}>
                  {client.active ? "Live" : "Hidden"}
                </Badge>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={client.active}
                  onChange={() => void toggleActive(client)}
                  className="h-4 w-4 accent-[rgb(var(--gold))]"
                />
                Show on the public site
              </label>
              <div className="mt-3 flex items-center gap-1">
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
                  disabled={index === clients.data!.length - 1}
                  onClick={() => void move(index, 1)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${client.name}`}
                  onClick={() => startEdit(client)}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Button>
                {canDelete ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${client.name}`}
                    onClick={() => setDeleteTarget(client)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-6 text-sm text-muted">
          No clients yet. Use “New client” to add one.
        </Card>
      )}

      <Card className="p-5 sm:p-6">
        <p className="eyebrow">Clients page</p>
        <h3 className="mt-1 font-serif text-2xl">Page text</h3>
        <p className="mt-1 text-sm text-muted">
          Leave the stat value or label empty and that stat stays hidden on the public site.
        </p>
        {clientsText ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Eyebrow"
                value={clientsText.eyebrow}
                onChange={(event) =>
                  setClientsText({ ...clientsText, eyebrow: event.target.value })
                }
              />
              <Input
                label="Headline"
                value={clientsText.headline}
                onChange={(event) =>
                  setClientsText({ ...clientsText, headline: event.target.value })
                }
              />
              <Input
                label="Stat value (optional)"
                value={clientsText.statValue}
                onChange={(event) =>
                  setClientsText({ ...clientsText, statValue: event.target.value })
                }
                placeholder="Leave empty to hide"
              />
              <Input
                label="Stat label (optional)"
                value={clientsText.statLabel}
                onChange={(event) =>
                  setClientsText({ ...clientsText, statLabel: event.target.value })
                }
                placeholder="Leave empty to hide"
              />
            </div>
            <label className="block text-sm">
              <span className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
                Intro
              </span>
              <textarea
                rows={3}
                value={clientsText.intro}
                onChange={(event) =>
                  setClientsText({ ...clientsText, intro: event.target.value })
                }
                className={textareaClass}
              />
            </label>
            <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line/15 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
              <p className="flex items-center gap-2 px-1 text-xs" aria-live="polite">
                {savingText ? (
                  <span className="text-muted">Saving…</span>
                ) : clientsTextDirty ? (
                  <>
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-gold" />
                    <span className="font-semibold text-gold">Unsaved changes</span>
                  </>
                ) : (
                  <span className="text-muted">All changes saved</span>
                )}
              </p>
              <Button onClick={() => void saveClientsText()} disabled={savingText || !clientsTextDirty}>
                {savingText ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {savingText ? "Saving…" : "Save page text"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Loading page text…</p>
        )}
      </Card>

      <Modal
        open={draft !== null}
        onOpenChange={(open) => {
          if (!open) setDraft(null);
        }}
        title={creating ? "New client" : "Edit client"}
        className="max-w-xl"
      >
        {draft ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={draft.name}
                onChange={(event) => updateDraft({ name: event.target.value })}
                required
              />
              <Input
                label="Order"
                type="number"
                min={0}
                value={draft.position}
                onChange={(event) => updateDraft({ position: Number(event.target.value) || 0 })}
              />
            </div>
            <ImageUploadField
              label="Logo"
              value={draft.logoUrl}
              onChange={(value) => updateDraft({ logoUrl: value })}
              uploadPath="/admin/clients/logo-upload"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              hint="PNG, JPG, WebP or SVG-safe via sharp, max 2 MB."
            />
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => updateDraft({ active: event.target.checked })}
                className="h-4 w-4 accent-[rgb(var(--gold))]"
              />
              Show on the public site
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button onClick={() => void saveClient()} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {saving ? "Saving…" : "Save client"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete this client?"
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
