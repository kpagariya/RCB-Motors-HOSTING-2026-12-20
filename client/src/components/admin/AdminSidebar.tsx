import { ExternalLink, X } from "lucide-react";
import { useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { UserRole } from "@rcbmotors/shared";
import { useAuth } from "../../features/auth/useAuth";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { useLeadSummary } from "../../features/leads/api";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { adminNavItems, navPath, type AdminNavItem } from "./navigation";

interface AdminSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/**
 * Active state is computed from pathname + search so tab-driven items
 * (Banners under Content, Enquiries under Leads) highlight precisely and
 * "Cars" does not stay lit on the Add-car page.
 */
function isItemActive(item: AdminNavItem, pathname: string, search: string): boolean {
  const path = navPath(item.to);
  if (item.to === "/admin") return pathname === "/admin";
  if (item.to === "/admin/inventory/new") return pathname === "/admin/inventory/new";
  if (item.to === "/admin/inventory") {
    return pathname.startsWith("/admin/inventory") && pathname !== "/admin/inventory/new";
  }
  if (path === "/admin/content") {
    const wantsBanners = item.to.includes("tab=banners");
    const hasBannersTab = new URLSearchParams(search).get("tab") === "banners";
    if (wantsBanners) return pathname === path && hasBannersTab;
    return pathname === path && !hasBannersTab;
  }
  if (item.to.includes("?")) {
    return pathname === path;
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AdminSidebar({ collapsed, mobileOpen, onCloseMobile }: AdminSidebarProps) {
  const { user } = useAuth();
  const location = useLocation();
  const role: UserRole = user?.role ?? "OWNER";
  const visibleItems = adminNavItems.filter(
    (item) =>
      (!item.ownerOnly || role === "OWNER") && (!item.roles || item.roles.includes(role))
  );
  const summary = useLeadSummary();
  const unread = summary.data?.unread.total ?? 0;

  // Ordered groups, preserving first-seen order of the nav definition.
  const groups: Array<{ label: string; items: AdminNavItem[] }> = [];
  for (const item of visibleItems) {
    const existing = groups.find((group) => group.label === item.group);
    if (existing) existing.items.push(item);
    else groups.push({ label: item.group, items: [item] });
  }

  // On small screens the sidebar is a modal drawer: trap focus inside it
  // while open and hand focus back to the trigger on close. (On desktop
  // `mobileOpen` is always false, so the trap stays inactive.)
  const sidebarRef = useRef<HTMLElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(mobileOpen, sidebarRef, {
    initialFocusRef: mobileCloseRef,
    onEscape: onCloseMobile
  });

  return (
    <aside
      ref={sidebarRef}
      id="admin-sidebar"
      className={cn(
        // The admin sidebar is always the dark #111113 surface with the
        // on-dark logo, in both themes (AGENTS.md brand assets).
        "fixed inset-y-0 left-0 z-50 flex w-[17rem] max-w-[85vw] flex-col border-r border-white/10 bg-[#111113] text-[#F3F0E9] transition-transform duration-200 ease-out motion-reduce:transition-none lg:z-30 lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        collapsed ? "lg:w-[5.25rem]" : "lg:w-[17rem]"
      )}
      aria-label="Admin navigation"
    >
      {/* h-20 matches the main topbar so both bottom borders line up.
          The logo link is absolutely centred, so the logo (or the collapsed
          mark) sits exactly in the middle of the sidebar at any width. */}
      <div className="relative flex h-20 shrink-0 items-center justify-end border-b border-white/10 px-[22px]">
        <Link
          to="/admin"
          onClick={onCloseMobile}
          aria-label="RCB Motors admin dashboard"
          className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          <span
            aria-hidden="true"
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[0.65rem] border border-white/10",
              collapsed ? "hidden lg:grid" : "hidden"
            )}
          >
            <img
              src="/android-chrome-512x512.png"
              alt=""
              className="block h-full w-full object-cover"
            />
          </span>
          <span className={cn("flex min-w-0 flex-col items-center leading-none", collapsed && "lg:hidden")}>
            <img
              src="/brand/logo-on-dark.png"
              alt="RCB Motors"
              width={1500}
              height={529}
              className="block h-12 w-auto shrink-0"
            />
            <span className="mt-1.5 text-[0.58rem] font-bold uppercase leading-none tracking-[0.24em] text-[#A6A196]">
              Admin console
            </span>
          </span>
        </Link>

        <Button
          ref={mobileCloseRef}
          variant="ghost"
          size="icon"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="ml-auto shrink-0 text-[#F3F0E9]/70 hover:bg-white/[0.06] hover:text-[#F3F0E9] lg:hidden"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </Button>
        {/* Collapse/expand lives in the main topbar (AdminLayout) so the
            sidebar header stays logo-only and the logo remains centred. */}
      </div>

      <nav
        data-nested-scroll
        aria-label="Admin sections"
        className="min-h-0 flex-1 overflow-y-auto px-2.5 py-4"
      >
        {groups.map((group, groupIndex) => (
          <div key={`${group.label}-${groupIndex}`} className={groupIndex > 0 ? "mt-5" : undefined}>
            {group.label ? (
              collapsed ? (
                <div aria-hidden="true" className="mx-3 mb-2 border-t border-white/10 lg:block" />
              ) : (
                <p className="px-3 pb-1.5 text-[0.58rem] font-bold uppercase tracking-[0.24em] text-white/35">
                  {group.label}
                </p>
              )
            ) : null}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item, location.pathname, location.search);
                const showUnread = item.to.startsWith("/admin/leads") && unread > 0;
                return (
                  <li key={`${item.to}-${item.label}`}>
                    <NavLink
                      to={item.to}
                      onClick={onCloseMobile}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-[0.84rem] font-bold transition-colors",
                        active
                          ? "border-gold/25 bg-gold/[0.12] text-gold shadow-[0_0_22px_rgb(212_169_60/0.16)]"
                          : "text-[#F3F0E9]/65 hover:bg-white/[0.05] hover:text-[#F3F0E9]",
                        collapsed && "lg:justify-center lg:px-0"
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gold shadow-[0_0_10px_rgb(212_169_60/0.9)]"
                        />
                      ) : null}
                      <Icon aria-hidden="true" className="h-[1.05rem] w-[1.05rem] shrink-0" />
                      <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")}>
                        {item.label}
                      </span>
                      {item.ownerOnly ? (
                        <span
                          className={cn(
                            "rounded-full border border-gold/25 bg-gold/[0.08] px-1.5 py-0.5 text-[0.5rem] font-semibold uppercase tracking-[0.14em] text-gold",
                            collapsed && "lg:hidden"
                          )}
                        >
                          Owner
                        </span>
                      ) : showUnread ? (
                        <span
                          className={cn(
                            "grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.6rem] font-semibold tabular-nums text-[#17130a]",
                            collapsed && "lg:absolute lg:right-1 lg:top-1 lg:h-2 lg:min-w-2 lg:p-0 lg:text-[0]"
                          )}
                          aria-label={`${unread} unread leads`}
                        >
                          {unread > 99 ? "99+" : unread}
                        </span>
                      ) : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-2.5">
        <Link
          to="/"
          title="View website"
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.82rem] font-bold text-[#F3F0E9]/65 transition-colors hover:bg-white/[0.05] hover:text-[#F3F0E9]",
            collapsed && "lg:justify-center lg:px-0"
          )}
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className={cn("truncate", collapsed && "lg:hidden")}>View website</span>
        </Link>
      </div>
    </aside>
  );
}
