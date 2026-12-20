import { useEffect, useState, type FormEvent } from "react";
import {
  AtSign,
  Building2,
  CalendarDays,
  KeyRound,
  Loader2,
  LogOut,
  MonitorSmartphone,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { siteSettingsSchema, successSchema, type SiteSettings } from "@rcbmotors/shared";
import { useAuth } from "../../features/auth/useAuth";
import { apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage, fieldErrorsFrom } from "../../lib/errors";
import { formatDate } from "../../lib/format";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";

const roleLabels = {
  OWNER: "Admin"
} as const;

const roleScope = {
  OWNER:
    "Full access: inventory, leads, content, settings and admin accounts, including purchase and expense data."
} as const;

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

function DealershipSettings() {
  const queryClient = useQueryClient();
  const settings = useQuery<SiteSettings>({
    queryKey: ["admin", "settings"],
    queryFn: ({ signal }) => apiGet("/admin/settings", siteSettingsSchema, signal)
  });
  const [draft, setDraft] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data) setDraft(settings.data);
  }, [settings.data]);

  if (settings.isPending) {
    return (
      <Card className="space-y-3 p-6" aria-busy="true">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-12 w-full rounded-xl" />
        ))}
        <span className="sr-only">Loading workspace settings…</span>
      </Card>
    );
  }
  if (settings.isError || !draft) {
    return (
      <Card className="p-6 text-sm text-muted" role="alert">
        Workspace settings could not be loaded.
      </Card>
    );
  }

  const dirty =
    Boolean(settings.data) && JSON.stringify(draft) !== JSON.stringify(settings.data);

  const setDealership = (patch: Partial<SiteSettings["dealership"]>) =>
    setDraft({ ...draft, dealership: { ...draft.dealership, ...patch } });

  const setSocial = (key: keyof SiteSettings["dealership"]["socials"], value: string) =>
    setDraft({
      ...draft,
      dealership: { ...draft.dealership, socials: { ...draft.dealership.socials, [key]: value } }
    });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await apiPatch("/admin/settings", draft, siteSettingsSchema);
      setDraft(updated);
      void queryClient.invalidateQueries({ queryKey: ["public"] });
      toast.success("Workspace settings saved");
    } catch (error) {
      toast.error(errorMessage(error, "The settings could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const socialKeys: Array<keyof SiteSettings["dealership"]["socials"]> = [
    "instagram",
    "facebook",
    "youtube",
    "linkedin",
    "x"
  ];

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={save} className="space-y-5">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-gold" />
          <div>
            <p className="eyebrow">Public site</p>
            <h3 className="mt-1 font-serif text-2xl">Dealership details</h3>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Dealership name"
            value={draft.dealership.name}
            onChange={(event) => setDealership({ name: event.target.value })}
            required
          />
          <Input
            label="Logo URL"
            value={draft.dealership.logoUrl}
            onChange={(event) => setDealership({ logoUrl: event.target.value })}
          />
          <Input
            label="Phone"
            value={draft.dealership.phone}
            onChange={(event) => setDealership({ phone: event.target.value })}
            required
          />
          <Input
            label="WhatsApp number"
            value={draft.dealership.whatsapp}
            onChange={(event) => setDealership({ whatsapp: event.target.value })}
            hint="Digits with country code, no spaces."
            required
          />
          <Input
            label="Email"
            type="email"
            value={draft.dealership.email}
            onChange={(event) => setDealership({ email: event.target.value })}
            required
          />
          <Input
            label="Opening hours"
            value={draft.dealership.openingHours}
            onChange={(event) => setDealership({ openingHours: event.target.value })}
          />
        </div>

        <Input
          label="Address"
          value={draft.dealership.address}
          onChange={(event) => setDealership({ address: event.target.value })}
        />

        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Social links
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {socialKeys.map((key) => (
              <Input
                key={key}
                label={key === "x" ? "X / Twitter" : key.charAt(0).toUpperCase() + key.slice(1)}
                value={draft.dealership.socials[key]}
                onChange={(event) => setSocial(key, event.target.value)}
                placeholder="https://…"
              />
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted">
              Homepage trust stats
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setDraft({
                  ...draft,
                  trustStats: [...draft.trustStats, { label: "", value: "", suffix: "" }]
                })
              }
              disabled={draft.trustStats.length >= 8}
            >
              <Plus className="h-3.5 w-3.5" />
              Add stat
            </Button>
          </div>
          <div className="mt-2 space-y-2">
            {draft.trustStats.map((stat, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <Input
                  label="Label"
                  value={stat.label}
                  onChange={(event) => {
                    const next = [...draft.trustStats];
                    const current = next[index] ?? { label: "", value: "", suffix: "" };
                    next[index] = { ...current, label: event.target.value };
                    setDraft({ ...draft, trustStats: next });
                  }}
                  wrapperClassName="flex-1 min-w-[8rem]"
                />
                <Input
                  label="Value"
                  value={stat.value}
                  onChange={(event) => {
                    const next = [...draft.trustStats];
                    const current = next[index] ?? { label: "", value: "", suffix: "" };
                    next[index] = { ...current, value: event.target.value };
                    setDraft({ ...draft, trustStats: next });
                  }}
                  wrapperClassName="w-24"
                />
                <Input
                  label="Suffix"
                  value={stat.suffix}
                  onChange={(event) => {
                    const next = [...draft.trustStats];
                    const current = next[index] ?? { label: "", value: "", suffix: "" };
                    next[index] = { ...current, suffix: event.target.value };
                    setDraft({ ...draft, trustStats: next });
                  }}
                  wrapperClassName="w-24"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove stat"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      trustStats: draft.trustStats.filter((_, itemIndex) => itemIndex !== index)
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Only publish numbers that are measured. No invented figures.
          </p>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-line/10 bg-surface-raised/40 p-4 text-sm">
          <input
            type="checkbox"
            checked={draft.showSoldCars}
            onChange={(event) => setDraft({ ...draft, showSoldCars: event.target.checked })}
            className="mt-0.5 h-4 w-4 accent-gold"
          />
          <span>
            <span className="font-medium text-foreground">Show sold cars in the public collection</span>
            <span className="mt-1 block text-xs text-muted">
              Sold cars remain navigable and display a sold notice on the detail page.
            </span>
          </span>
        </label>

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line/15 bg-surface/95 p-3 shadow-lift backdrop-blur-xl">
          <p className="flex items-center gap-2 px-1 text-xs" aria-live="polite">
            {saving ? (
              <span className="text-muted">Saving…</span>
            ) : dirty ? (
              <>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-gold" />
                <span className="font-semibold text-gold">Unsaved changes</span>
              </>
            ) : (
              <span className="text-muted">All changes saved</span>
            )}
          </p>
          <Button type="submit" disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {saving ? "Saving…" : "Save workspace settings"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function AdminSettings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  useEffect(() => {
    if (location.hash !== "#change-password") return;
    const timer = window.setTimeout(() => {
      document
        .getElementById("change-password")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  if (!user) return null;

  const onChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: PasswordErrors = {};
    if (!currentPassword) nextErrors.currentPassword = "Enter your current password";
    if (newPassword.length < 12) nextErrors.newPassword = "Use at least 12 characters";
    if (newPassword === currentPassword) {
      nextErrors.newPassword = "Choose a password different from your current one";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await apiPost(
        "/auth/change-password",
        { currentPassword, newPassword },
        successSchema
      );
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(errorMessage(error, "Could not update your password. Please try again."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/admin/login", { replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  const onSignOutAllDevices = async () => {
    setSigningOutAll(true);
    try {
      await apiPost("/admin/logout-all-devices", {}, successSchema);
      toast.success("Signed out of all devices");
      navigate("/admin/login", { replace: true });
    } catch {
      toast.error("Could not sign out of all devices. Please try again.");
    } finally {
      setSigningOutAll(false);
    }
  };

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Dealership details shown on the public site, plus your own profile and credentials."
      />

      <DealershipSettings />

      <div className="grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Profile</p>
                <h3 className="mt-1.5 font-serif text-2xl">{user.name}</h3>
              </div>
              <Badge variant="success">Active</Badge>
            </div>

            <dl className="mt-6 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <AtSign aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div>
                  <dt className="text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                    Username
                  </dt>
                  <dd className="mt-0.5 font-medium">@{user.username}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <UserRound aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div>
                  <dt className="text-[0.65rem] uppercase tracking-[0.14em] text-muted">Role</dt>
                  <dd className="mt-0.5 font-medium">{roleLabels[user.role]}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div>
                  <dt className="text-[0.65rem] uppercase tracking-[0.14em] text-muted">Phone</dt>
                  <dd className="mt-0.5 font-medium">{user.phone ?? "Not added"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <div>
                  <dt className="text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                    Member since
                  </dt>
                  <dd className="mt-0.5 font-medium">{formatDate(user.createdAt)}</dd>
                </div>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-gold" />
              <p className="eyebrow">Role & access</p>
            </div>
            <h3 className="mt-2 font-serif text-xl">{roleLabels[user.role]} access</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{roleScope[user.role]}</p>
            <p className="mt-4 border-t border-line/10 pt-4 text-xs leading-relaxed text-muted">
              Role changes are made by the owner from the Users page and take effect on your next
              request.
            </p>
          </Card>
        </div>

        <div className="space-y-5">
          <Card id="change-password" className="scroll-mt-24 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <KeyRound aria-hidden="true" className="h-4 w-4 text-gold" />
              <p className="eyebrow">Security</p>
            </div>
            <h3 className="mt-2 font-serif text-2xl">Change password</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Use at least 12 characters. You will stay signed in on this device after updating.
            </p>

            <form onSubmit={onChangePassword} className="mt-5 space-y-4" noValidate>
              <Input
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                error={errors.currentPassword}
                required
              />
              <Input
                label="New password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                error={errors.newPassword}
                hint="Between 12 and 72 characters."
                required
              />
              <Input
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                error={errors.confirmPassword}
                required
              />

              {formError ? (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                  {formError}
                </p>
              ) : null}

              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                    Updating…
                  </>
                ) : (
                  "Update password"
                )}
              </Button>
            </form>
          </Card>

          <Card className="p-5 sm:p-6">
            <p className="eyebrow">Session</p>
            <h3 className="mt-2 font-serif text-xl">Sign out of this device</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Your session lasts 8 hours. Sign out when using a shared computer.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={onSignOut} disabled={signingOut || signingOutAll}>
                <LogOut aria-hidden="true" className="h-4 w-4" />
                {signingOut ? "Signing out…" : "Sign out"}
              </Button>
              <Button
                variant="secondary"
                onClick={onSignOutAllDevices}
                disabled={signingOut || signingOutAll}
              >
                <MonitorSmartphone aria-hidden="true" className="h-4 w-4" />
                {signingOutAll ? "Signing out…" : "Log out of all devices"}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
