import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  SearchX,
  UserCheck,
  UserPlus,
  UserX,
  UsersRound
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  authUserListSchema,
  authUserSchema,
  successSchema,
  type AuthUser,
  type CreateUserInput,
  type UpdateUserInput,
  type UserRole
} from "@rcbmotors/shared";
import { useAuth } from "../../features/auth/useAuth";
import { apiGet, apiPatch, apiPost } from "../../lib/api";
import { errorMessage, fieldErrorsFrom } from "../../lib/errors";
import { formatDate } from "../../lib/format";
import { AdminEmptyState } from "../../components/admin/AdminEmptyState";
import { AdminRowMenu } from "../../components/admin/AdminRowMenu";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";

const roleLabels: Record<UserRole, string> = {
  OWNER: "Admin"
};

function roleBadgeVariant(role: UserRole) {
  void role;
  return "gold" as const;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<AuthUser | null>(null);
  const [resetUser, setResetUser] = useState<AuthUser | null>(null);
  const [deactivateUser, setDeactivateUser] = useState<AuthUser | null>(null);

  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => apiGet("/admin/users", authUserListSchema),
    staleTime: 15_000
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "users"] });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiPatch(`/admin/users/${id}`, { isActive }, authUserSchema),
    onSuccess: (updated) => {
      toast.success(updated.isActive ? "Account reactivated" : "Account deactivated");
      setDeactivateUser(null);
      void refresh();
    },
    onError: (error) => {
      toast.error(errorMessage(error, "Could not update the account."));
    }
  });

  const users = usersQuery.data ?? [];
  const activeCount = users.filter((user) => user.isActive).length;
  const term = search.trim().toLowerCase();
  const filtered = users.filter(
    (user) =>
      term.length === 0 ||
      user.name.toLowerCase().includes(term) ||
      user.username.toLowerCase().includes(term)
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Administration"
        title="Users"
        description="Create admin accounts, reset passwords and control access. Every admin account has full access to the panel."
        actions={
          <Button onClick={() => setCreateOpen(true)} size="sm">
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            Add admin
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted">
          {users.length} admin account{users.length === 1 ? "" : "s"} · {activeCount} active
        </p>
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <Input
            type="search"
            aria-label="Search admin accounts"
            placeholder="Search name or username"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {usersQuery.isLoading ? (
        <div className="space-y-3 rounded-2xl border border-line/10 bg-surface/50 p-4">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-40 max-w-full" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="hidden h-6 w-16 sm:block" />
            </div>
          ))}
        </div>
      ) : usersQuery.isError ? (
        <AdminEmptyState
          icon={AlertTriangle}
          title="Could not load the team"
          description="The account list is unavailable right now. Check your connection and try again."
        >
          <Button variant="secondary" onClick={() => void usersQuery.refetch()}>
            Try again
          </Button>
        </AdminEmptyState>
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={search ? SearchX : UsersRound}
          title={search ? "No matching admin accounts" : "No admin accounts yet"}
          description={
            search
              ? "Try a different name or username, or clear the search."
              : "Add your first admin account to start sharing panel access."
          }
        >
          {search ? (
            <Button variant="secondary" onClick={() => setSearch("")}>
              Clear search
            </Button>
          ) : (
            <Button onClick={() => setCreateOpen(true)}>
              <UserPlus aria-hidden="true" className="h-4 w-4" />
              Add admin
            </Button>
          )}
        </AdminEmptyState>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-line/10 bg-surface/55 md:block">
            <div data-nested-scroll className="max-h-[70vh] overflow-auto">
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">Team accounts and their access</caption>
              <thead className="border-b border-line/10 text-[0.62rem] uppercase tracking-[0.16em] text-muted [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-surface-raised">
                <tr>
                  <th scope="col" className="w-[38%] px-4 py-3 font-semibold">
                    Member
                  </th>
                  <th scope="col" className="w-[13%] px-3 py-3 font-semibold">
                    Role
                  </th>
                  <th scope="col" className="w-[13%] px-3 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="w-[18%] px-3 py-3 font-semibold">
                    Added
                  </th>
                  <th scope="col" className="w-[18%] px-3 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/10">
                {filtered.map((user) => {
                  const isSelf = user.id === currentUser?.id;
                  return (
                    <tr key={user.id} className="transition-colors hover:bg-foreground/[0.025]">
                      <td className="px-4 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/[0.07] text-[0.65rem] font-semibold text-gold">
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {user.name}
                              {isSelf ? <span className="ml-1.5 text-xs text-muted">(you)</span> : null}
                            </p>
                            <p className="truncate text-xs text-muted">@{user.username}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant={roleBadgeVariant(user.role)}>{roleLabels[user.role]}</Badge>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant={user.isActive ? "success" : "danger"}>
                          {user.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-muted">{formatDate(user.createdAt)}</td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setEditUser(user)}
                            aria-label={`Edit ${user.name}`}
                            title="Edit member"
                          >
                            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                          </Button>
                          <AdminRowMenu
                            label={`More actions for ${user.name}`}
                            items={[
                              ...(!isSelf
                                ? [
                                    {
                                      label: "Reset password",
                                      icon: KeyRound,
                                      onClick: () => setResetUser(user)
                                    }
                                  ]
                                : []),
                              ...(!isSelf && user.isActive
                                ? [
                                    {
                                      label: "Deactivate account",
                                      icon: UserX,
                                      danger: true,
                                      onClick: () => setDeactivateUser(user)
                                    }
                                  ]
                                : []),
                              ...(!isSelf && !user.isActive
                                ? [
                                    {
                                      label: "Reactivate account",
                                      icon: UserCheck,
                                      disabled:
                                        statusMutation.isPending &&
                                        statusMutation.variables?.id === user.id,
                                      onClick: () =>
                                        statusMutation.mutate({ id: user.id, isActive: true })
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

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((user) => {
              const isSelf = user.id === currentUser?.id;
              return (
                <li
                  key={user.id}
                  className="rounded-2xl border border-line/10 bg-surface/55 p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/[0.07] text-[0.68rem] font-semibold text-gold">
                      {initials(user.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {user.name}
                        {isSelf ? <span className="ml-1.5 text-xs text-muted">(you)</span> : null}
                      </p>
                      <p className="truncate text-xs text-muted">@{user.username}</p>
                    </div>
                    <Badge variant={user.isActive ? "success" : "danger"}>
                      {user.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge variant={roleBadgeVariant(user.role)}>{roleLabels[user.role]}</Badge>
                    <span>Added {formatDate(user.createdAt)}</span>
                    {user.phone ? <span>{user.phone}</span> : null}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-line/10 pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditUser(user)}
                    >
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    {!isSelf ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setResetUser(user)}
                      >
                        <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
                        Reset password
                      </Button>
                    ) : null}
                    {!isSelf ? (
                      user.isActive ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-red-600 dark:text-red-400"
                          onClick={() => setDeactivateUser(user)}
                          disabled={
                            statusMutation.isPending &&
                            statusMutation.variables?.id === user.id
                          }
                        >
                          <UserX aria-hidden="true" className="h-3.5 w-3.5" />
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({ id: user.id, isActive: true })
                          }
                          disabled={
                            statusMutation.isPending &&
                            statusMutation.variables?.id === user.id
                          }
                        >
                          <UserCheck aria-hidden="true" className="h-3.5 w-3.5" />
                          Reactivate
                        </Button>
                      )
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={() => void refresh()}
      />
      <EditUserDialog
        user={editUser}
        onOpenChange={(open) => {
          if (!open) setEditUser(null);
        }}
        onSaved={() => void refresh()}
      />
      <ResetPasswordDialog
        user={resetUser}
        onOpenChange={(open) => {
          if (!open) setResetUser(null);
        }}
      />

      <Modal
        open={Boolean(deactivateUser)}
        onOpenChange={(open) => {
          if (!open) setDeactivateUser(null);
        }}
        title="Deactivate account?"
        description={
          deactivateUser
            ? `${deactivateUser.name} will be signed out immediately and unable to sign in until reactivated.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeactivateUser(null)}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={statusMutation.isPending}
              onClick={() => {
                if (!deactivateUser) return;
                statusMutation.mutate({ id: deactivateUser.id, isActive: false });
              }}
            >
              {statusMutation.isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Deactivating…
                </>
              ) : (
                "Deactivate"
              )}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          Their history and audit records stay intact. You can reactivate the account at any time.
        </p>
      </Modal>
    </div>
  );
}

interface CreateErrors {
  name?: string;
  username?: string;
  password?: string;
  phone?: string;
}

function CreateUserDialog({
  open,
  onOpenChange,
  onSaved
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<CreateErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setUsername("");
    setPassword("");
    setPhone("");
    setErrors({});
    setFormError(null);
  }, [open]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: CreateErrors = {};
    if (name.trim().length < 2) nextErrors.name = "Enter the team member's name";
    if (username.trim().length < 3) nextErrors.username = "Use at least 3 characters";
    if (password.length < 8) nextErrors.password = "Use at least 8 characters";
    if (phone.trim() && phone.trim().length < 6) nextErrors.phone = "Enter a valid phone number";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const input: CreateUserInput = {
        name: name.trim(),
        username: username.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {})
      };
      const created = await apiPost("/admin/users", input, authUserSchema);
      toast.success(`${created.name} can now sign in`);
      onSaved();
      onOpenChange(false);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(errorMessage(error, "Could not create the account."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Add admin account"
      description="Create an admin account with full panel access. They sign in with this username and password."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
          autoComplete="name"
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            error={errors.username}
            hint="Lower-case letters, numbers, dots, underscores or hyphens."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          <Input
            label="Phone (optional)"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={errors.phone}
            autoComplete="tel"
          />
        </div>
        <Input
          label="Temporary password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="At least 8 characters. Share it securely; they can change it later."
          autoComplete="new-password"
          required
        />
        {formError ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Creating…
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Create account
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserDialog({
  user,
  onOpenChange,
  onSaved
}: {
  user: AuthUser | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? "");
    setNameError(undefined);
    setFormError(null);
  }, [user]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setFormError(null);

    if (name.trim().length < 2) {
      setNameError("Enter the team member's name");
      return;
    }
    setNameError(undefined);
    setSubmitting(true);
    try {
      const input: UpdateUserInput = {
        name: name.trim(),
        phone: phone.trim() ? phone.trim() : null
      };
      const updated = await apiPatch(`/admin/users/${user.id}`, input, authUserSchema);
      toast.success(`${updated.name} updated`);
      onSaved();
      onOpenChange(false);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (fieldErrors.name) setNameError(fieldErrors.name);
      else setFormError(errorMessage(error, "Could not update the account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(user)}
      onOpenChange={onOpenChange}
      title={user ? `Edit ${user.name}` : "Edit admin"}
      description={
        "Every admin account has full panel access. You can update the display name and phone number."
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="Full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={nameError}
          autoComplete="name"
          required
        />
        <Input
          label="Phone (optional)"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          autoComplete="tel"
        />
        {user ? (
          <p className="text-xs text-muted">
            Username <span className="font-medium text-foreground">@{user.username}</span> cannot
            be changed. Reset the password to give them a new one.
          </p>
        ) : null}

        {formError ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordDialog({
  user,
  onOpenChange
}: {
  user: AuthUser | null;
  onOpenChange: (open: boolean) => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setNewPassword("");
    setConfirmPassword("");
    setErrors({});
    setFormError(null);
  }, [user]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    setFormError(null);

    const nextErrors: { newPassword?: string; confirmPassword?: string } = {};
    if (newPassword.length < 8) nextErrors.newPassword = "Use at least 8 characters";
    if (confirmPassword !== newPassword) nextErrors.confirmPassword = "Passwords do not match";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await apiPost(`/admin/users/${user.id}/reset-password`, { newPassword }, successSchema);
      toast.success(`Password reset for ${user.name}`);
      onOpenChange(false);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setFormError(errorMessage(error, "Could not reset the password."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(user)}
      onOpenChange={onOpenChange}
      title="Reset password"
      description={
        user
          ? `Set a new password for ${user.name} (@${user.username}). Any sign-in lockout is cleared.`
          : undefined
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label="New password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          error={errors.newPassword}
          hint="Between 8 and 72 characters. Share it with the team member securely."
          autoComplete="new-password"
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={errors.confirmPassword}
          autoComplete="new-password"
          required
        />

        {formError ? (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Resetting…
              </>
            ) : (
              "Reset password"
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
