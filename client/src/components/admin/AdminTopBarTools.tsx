import { ChevronDown, FileText, HandCoins, Plus, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/useAuth";
import { cn } from "../../lib/utils";

/**
 * Top-bar inventory search: submitting lands on the Cars page with the term
 * applied (GET /admin/cars?q=… via the inventory route's own search state).
 */
export function AdminSearch({
  autoFocus = false,
  className
}: {
  autoFocus?: boolean;
  className?: string;
}) {
  const navigate = useNavigate();
  const [term, setTerm] = useState("");

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const q = term.trim();
    navigate(q ? `/admin/inventory?q=${encodeURIComponent(q)}` : "/admin/inventory");
  };

  return (
    <form onSubmit={onSubmit} role="search" className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={term}
        autoFocus={autoFocus}
        onChange={(event) => setTerm(event.target.value)}
        placeholder="Search stock ID, car…"
        aria-label="Search inventory"
        className="h-10 w-full rounded-full border border-line/15 bg-surface-raised/70 pl-9 pr-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted/80 hover:border-gold/35 focus:border-gold/60 focus:ring-2 focus:ring-gold/20"
      />
    </form>
  );
}

/** Quick-actions menu: the actions staff reach for most, from any page. */
export function AdminQuickActions() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const canEdit = user?.role === "OWNER";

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

  const actions = [
    ...(canEdit
      ? [{ to: "/admin/inventory/new", label: "Add a vehicle", icon: Plus }]
      : []),
    { to: "/admin/leads", label: "Work the leads", icon: HandCoins },
    ...(canEdit ? [{ to: "/admin/content", label: "Update content", icon: FileText }] : [])
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 items-center gap-1.5 rounded-full border border-gold/35 px-3 text-sm font-medium text-gold transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 sm:px-4"
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
        <span className="hidden xl:inline">Quick actions</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("hidden h-3.5 w-3.5 transition-transform xl:block", open && "rotate-180")}
        />
      </button>
      {open ? (
        <div
          role="menu"
          aria-label="Quick actions"
          className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-gold/25 bg-surface-raised p-1.5 shadow-lift"
        >
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-gold/[0.08] hover:text-foreground"
              >
                <Icon aria-hidden="true" className="h-4 w-4 text-gold" />
                {action.label}
              </Link>
            );
          })}
          <div className="mt-1 border-t border-line/10 pt-1">
            <Link
              to="/"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground/80 transition-colors hover:bg-gold/[0.08] hover:text-foreground"
            >
              View website
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
