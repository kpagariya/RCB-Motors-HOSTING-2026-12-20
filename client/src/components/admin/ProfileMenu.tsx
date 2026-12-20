import { useEffect, useRef, useState } from "react";
import { ChevronDown, KeyRound, LogOut, Settings } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../features/auth/useAuth";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/Badge";

const roleLabels = {
  OWNER: "Admin"
} as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast.success("Signed out");
      navigate("/admin/login", { replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-10 items-center gap-2 rounded-full border border-line/12 bg-surface/60 pl-1 pr-2 text-left transition-colors hover:border-gold/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 sm:gap-3 sm:pr-3"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold/30 bg-gold/10 text-[0.68rem] font-semibold tracking-[0.08em] text-gold">
          {initials(user.name)}
        </span>
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block max-w-[9rem] truncate text-[0.8rem] font-medium text-foreground">
            {user.name}
          </span>
          <span className="block text-[0.62rem] uppercase tracking-[0.16em] text-muted">
            {roleLabels[user.role]}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn("hidden h-3.5 w-3.5 shrink-0 text-muted transition-transform sm:block", open && "rotate-180")}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Profile menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line/12 bg-surface shadow-lift"
        >
          <div className="border-b border-line/10 px-4 py-3">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="mt-0.5 truncate text-xs text-muted">@{user.username}</p>
            <Badge variant="gold" className="mt-2">
              {roleLabels[user.role]}
            </Badge>
          </div>
          <div className="p-1.5">
            <Link
              to="/admin/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <Settings aria-hidden="true" className="h-4 w-4 text-muted" />
              Account settings
            </Link>
            <Link
              to="/admin/settings#change-password"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <KeyRound aria-hidden="true" className="h-4 w-4 text-muted" />
              Change password
            </Link>
          </div>
          <div className="border-t border-line/10 p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              disabled={signingOut}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-60 dark:text-red-400"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
