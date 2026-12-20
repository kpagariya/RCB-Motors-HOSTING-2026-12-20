import { Menu, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Outlet, useLocation } from "react-router-dom";
import { cn } from "../../lib/utils";
import { PageTransition } from "../motion/PageTransition";
import { ThemeToggle } from "../theme/ThemeToggle";
import { Button } from "../ui/Button";
import { AdminSidebar } from "./AdminSidebar";
import { AdminQuickActions, AdminSearch } from "./AdminTopBarTools";
import { findNavItem } from "./navigation";
import { ProfileMenu } from "./ProfileMenu";

const SIDEBAR_STORAGE_KEY = "rcb-admin-sidebar-collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function AdminLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const current = findNavItem(location.pathname);

  useEffect(() => {
    const previous = document.title;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    document.title = current ? `${current.label} · RCB Motors Admin` : "RCB Motors Admin";
  }, [current]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // Private browsing can block storage; the layout still works.
    }
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-dvh bg-background">
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <a
        href="#admin-main"
        className="sr-only z-[70] rounded-full bg-gold px-4 py-2 text-sm font-medium text-[#17130a] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to admin content
      </a>

      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
        />
      ) : null}

      <div
        className={cn(
          "flex min-h-dvh min-w-0 flex-col lg:pl-[17rem]",
          collapsed && "lg:pl-[5.25rem]"
        )}
      >
        <header className="sticky top-0 z-30 border-b border-line/10 bg-background/88 backdrop-blur-xl">
          <div className="flex h-20 min-w-0 items-center gap-2 px-3 sm:gap-4 sm:px-5 lg:px-8">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-controls="admin-sidebar"
              aria-expanded={mobileOpen}
              className="shrink-0 lg:hidden"
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden shrink-0 text-muted hover:text-gold lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" className="h-4 w-4" />
              ) : (
                <PanelLeftClose aria-hidden="true" className="h-4 w-4" />
              )}
            </Button>

            <div className="min-w-0 flex-1">
              <p className="hidden text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-gold sm:block">
                Admin
              </p>
              <h1 className="truncate font-serif text-lg leading-tight sm:text-xl">
                {current?.label ?? "Admin"}
              </h1>
            </div>

            <AdminSearch className="hidden w-52 shrink-0 lg:block xl:w-72" />

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileSearchOpen((value) => !value)}
                aria-label="Search inventory"
                aria-expanded={mobileSearchOpen}
                className="text-muted hover:text-gold lg:hidden"
              >
                <Search aria-hidden="true" className="h-5 w-5" />
              </Button>
              <AdminQuickActions />
              <ThemeToggle />
              <ProfileMenu />
            </div>
          </div>
          {mobileSearchOpen ? (
            <div className="border-t border-line/10 px-3 py-3 sm:px-5 lg:hidden">
              <AdminSearch autoFocus />
            </div>
          ) : null}
        </header>

        <main id="admin-main" className="min-w-0 flex-1 px-3 py-6 sm:px-5 lg:px-8 lg:py-9">
          <div className="mx-auto w-full min-w-0 max-w-6xl">
            <PageTransition subtle>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
