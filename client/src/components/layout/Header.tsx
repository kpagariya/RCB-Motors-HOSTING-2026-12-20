import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, GitCompareArrows, Heart, Menu, Phone, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Magnetic } from "../motion/Magnetic";
import { EASE_OUT } from "../motion/motion";
import { useCompare } from "../../features/compare/compare-context";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { lockPageScroll, unlockPageScroll } from "../../hooks/useLenis";
import { useSettings } from "../../features/public/api";
import { useWishlist } from "../../features/wishlist/wishlist-context";
import { cn } from "../../lib/utils";
import { site, whatsappHref } from "../../lib/site";
import { ThemeToggle } from "../theme/ThemeToggle";
import { buttonVariants } from "../ui/button-variants";
import { WhatsAppIcon } from "../ui/WhatsAppIcon";
import { Logo } from "./Logo";

const navItems = [
  { label: "HOME", to: "/", end: true },
  { label: "OUR COLLECTION", to: "/collection" },
  { label: "SELL YOUR CAR", to: "/sell-your-car" },
  { label: "BESPOKE SOURCING", to: "/bespoke-sourcing" }
] as const;

const aboutLinks = [
  { label: "About Us", to: "/about" },
  { label: "Our Founders", to: "/our-founders" },
  { label: "Our Clients", to: "/clients" }
] as const;

export function Header() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const wishlist = useWishlist();
  const compare = useCompare();
  const settings = useSettings();

  // The home hero is always dark artwork, so at the top of the home page the
  // pill stays visible as dark glass with light type in both themes instead
  // of turning transparent (which hid the logo in light mode).
  const overHero = location.pathname === "/" && !scrolled && !menuOpen;

  const phone = settings.data?.dealership.phone ?? site.phone;
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const whatsappNumber = settings.data?.dealership.whatsapp ?? site.whatsappNumber;

  // Floating pill: always pinned at the top while scrolling; it only
  // changes appearance (transparent over the hero → frosted glass) once
  // the page scrolls. The setter is guarded so scroll events between
  // threshold crossings do not re-render the header.
  useEffect(() => {
    const onScroll = () => {
      const nextScrolled = window.scrollY > 12;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    lockPageScroll();
    document.body.style.overflow = "hidden";
    return () => {
      unlockPageScroll();
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  // Desktop About dropdown: click/Enter toggles, arrows move within the
  // menu, Escape closes and returns focus to the trigger, and focus leaving
  // the dropdown (or a route change / outside click) closes it.
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(true);
  const aboutWrapRef = useRef<HTMLDivElement>(null);
  const aboutButtonRef = useRef<HTMLButtonElement>(null);
  const aboutMenuRef = useRef<HTMLDivElement>(null);
  const aboutActive = aboutLinks.some((link) => location.pathname === link.to);

  useEffect(() => {
    setAboutOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!aboutOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (aboutWrapRef.current && !aboutWrapRef.current.contains(event.target as Node)) {
        setAboutOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [aboutOpen]);

  const focusAboutItem = (index: number) => {
    const items = aboutMenuRef.current?.querySelectorAll<HTMLAnchorElement>("[data-about-item]");
    const target = items?.[index];
    target?.focus();
  };

  const onAboutButtonKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setAboutOpen(true);
      window.requestAnimationFrame(() => focusAboutItem(0));
    }
  };

  const onAboutMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setAboutOpen(false);
      aboutButtonRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(
      aboutMenuRef.current?.querySelectorAll<HTMLAnchorElement>("[data-about-item]") ?? []
    );
    const currentIndex = items.indexOf(document.activeElement as HTMLAnchorElement);
    const nextIndex =
      event.key === "ArrowDown"
        ? (currentIndex + 1) % items.length
        : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  };

  // Keep keyboard focus inside the mobile drawer while it is open and
  // return it to the menu button when it closes.
  const drawerPanelRef = useRef<HTMLDivElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(menuOpen, drawerPanelRef, {
    initialFocusRef: drawerCloseRef,
    onEscape: closeMenu
  });

  return (
    <>
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4 sm:pt-4">
        {/* Floating pill: detached from the viewport edges, transparent over
            the hero at the top, glass with a soft shadow once scrolled. */}
        <div
          style={
            overHero
              ? ({ "--fg": "243 240 233", "--muted": "166 161 150", "--line": "255 255 255", "--gold": "212 169 60", "--gold-soft": "212 169 60" } as CSSProperties)
              : undefined
          }
          className={cn(
            "mx-auto flex h-[4.5rem] w-full max-w-[1240px] items-center justify-between gap-3 rounded-full border px-4 transition-[background-color,border-color,box-shadow] duration-300 ease-out motion-reduce:transition-none sm:px-6",
            overHero
              ? "border-white/10 bg-[#07070A]/80 shadow-lift backdrop-blur-xl"
              : scrolled || menuOpen
                ? "luxury-inset border-white/10 bg-background/85 shadow-lift backdrop-blur-xl"
                : "border-transparent bg-transparent shadow-none"
          )}
        >
          <Logo
            onNavigate={closeMenu}
            variant={overHero ? "dark" : "auto"}
            heightClass="h-12 min-[480px]:h-14"
          />

          <nav aria-label="Primary" className="hidden items-center gap-5 xl:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={"end" in item ? item.end : undefined}
                className={({ isActive }) =>
                  cn(
                    "nav-link inline-flex min-h-11 items-center whitespace-nowrap text-[0.72rem] font-medium tracking-[0.14em] transition-colors",
                    isActive ? "is-active text-gold" : "text-foreground/75 hover:text-gold"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div
              ref={aboutWrapRef}
              className="relative"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setAboutOpen(false);
                }
              }}
            >
              <button
                ref={aboutButtonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={aboutOpen}
                aria-controls="about-menu"
                onClick={() => setAboutOpen((open) => !open)}
                onKeyDown={onAboutButtonKeyDown}
                className={cn(
                  "nav-link inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-[0.72rem] font-medium tracking-[0.14em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  aboutActive || aboutOpen ? "is-active text-gold" : "text-foreground/75 hover:text-gold"
                )}
              >
                ABOUT
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
                    aboutOpen && "rotate-180"
                  )}
                />
              </button>
              {aboutOpen ? (
                <div
                  id="about-menu"
                  ref={aboutMenuRef}
                  role="menu"
                  aria-label="About"
                  onKeyDown={onAboutMenuKeyDown}
                  className={cn(
                    "luxury-inset absolute right-0 top-full z-50 mt-3 min-w-44 overflow-hidden rounded-2xl p-1.5 shadow-glow backdrop-blur-xl",
                    overHero ? "border-white/15 bg-[#111113]/95" : "border-gold/25 bg-surface-raised/95"
                  )}
                >
                  {aboutLinks.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      role="menuitem"
                      data-about-item
                      onClick={() => setAboutOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          "block rounded-xl px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                          isActive
                            ? "text-gold"
                            : overHero
                              ? "text-[#F3F0E9]/85 hover:bg-white/5 hover:text-gold"
                              : "text-foreground/85 hover:bg-foreground/[0.05] hover:text-gold"
                        )
                      }
                    >
                      {link.label}
                    </NavLink>
                  ))}
                </div>
              ) : null}
            </div>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link
              to="/wishlist"
              aria-label={
                wishlist.count > 0
                  ? `Wishlist, ${wishlist.count} ${wishlist.count === 1 ? "car" : "cars"} saved`
                  : "Wishlist"
              }
              className="relative grid h-11 w-11 place-items-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              <Heart aria-hidden="true" className="h-5 w-5" />
              {wishlist.count > 0 ? (
                <span
                  key={wishlist.count}
                  className="animate-badge-pop absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.62rem] font-semibold tabular-nums text-[#17130a] motion-reduce:animate-none"
                >
                  {wishlist.count}
                </span>
              ) : null}
            </Link>
            <Link
              to="/compare"
              aria-label={
                compare.count > 0
                  ? `Compare, ${compare.count} ${compare.count === 1 ? "car" : "cars"} shortlisted`
                  : "Compare cars"
              }
              className="relative grid h-11 w-11 place-items-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 max-[479px]:hidden"
            >
              <GitCompareArrows aria-hidden="true" className="h-5 w-5" />
              {compare.count > 0 ? (
                <span
                  key={compare.count}
                  className="animate-badge-pop absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.62rem] font-semibold tabular-nums text-[#17130a] motion-reduce:animate-none"
                >
                  {compare.count}
                </span>
              ) : null}
            </Link>
            <a
              href={phoneHref}
              aria-label={`Call RCB Motors on ${phone}`}
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "hidden items-center gap-2 lg:inline-flex"
              )}
            >
              <Phone aria-hidden="true" className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Call</span>
            </a>
            <Magnetic className="hidden xl:inline-block">
              <Link
                to="/contact"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "items-center gap-2"
                )}
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                CONTACT US
              </Link>
            </Magnetic>
            <Link
              to="/contact"
              onClick={closeMenu}
              aria-label="Contact RCB Motors"
              className={cn(
                buttonVariants({ variant: "secondary", size: "icon" }),
                "max-[479px]:hidden xl:hidden"
              )}
            >
              <WhatsAppIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 xl:hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menuOpen ? "close" : "open"}
                  className="inline-flex"
                  initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                  transition={{ duration: 0.15, ease: EASE_OUT }}
                >
                  {menuOpen ? (
                    <X aria-hidden="true" className="h-5 w-5" />
                  ) : (
                    <Menu aria-hidden="true" className="h-5 w-5" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            id="mobile-navigation"
            className="fixed inset-0 z-50 xl:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            <motion.button
              type="button"
              aria-label="Close menu"
              onClick={closeMenu}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              ref={drawerPanelRef}
              className="absolute inset-y-0 right-0 flex w-[min(21rem,90vw)] flex-col border-l border-white/10 bg-background shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
            <div className="flex h-[4.5rem] items-center justify-between border-b border-white/10 px-5">
              <Logo onNavigate={closeMenu} heightClass="h-12" />
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={closeMenu}
                aria-label="Close menu"
                className="grid h-11 w-11 place-items-center rounded-full text-foreground/75 hover:bg-foreground/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <motion.nav
              aria-label="Mobile"
              data-nested-scroll
              className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-4"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } }
              }}
            >
              {navItems.map((item) => (
                <motion.div
                  key={item.to}
                  variants={{
                    hidden: { opacity: 0, x: 16 },
                    show: { opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_OUT } }
                  }}
                >
                  <NavLink
                    to={item.to}
                    end={"end" in item ? item.end : undefined}
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      cn(
                        "flex min-h-11 items-center rounded-xl px-3 py-3 text-[0.8rem] tracking-[0.12em] transition-colors hover:bg-foreground/[0.05]",
                        isActive ? "text-gold" : "text-foreground/85 hover:text-gold"
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </motion.div>
              ))}
              <motion.div
                variants={{
                  hidden: { opacity: 0, x: 16 },
                  show: { opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_OUT } }
                }}
              >
                <button
                  type="button"
                  aria-expanded={mobileAboutOpen}
                  aria-controls="mobile-about-links"
                  onClick={() => setMobileAboutOpen((open) => !open)}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-3 text-[0.8rem] tracking-[0.12em] transition-colors hover:bg-foreground/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                    aboutActive ? "text-gold" : "text-foreground/85 hover:text-gold"
                  )}
                >
                  ABOUT
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "h-4 w-4 transition-transform duration-200 motion-reduce:transition-none",
                      mobileAboutOpen && "rotate-180"
                    )}
                  />
                </button>
                {mobileAboutOpen ? (
                  <div id="mobile-about-links" className="ml-3 mt-1 space-y-1 border-l border-gold/25 pl-3">
                    {aboutLinks.map((link) => (
                      <NavLink
                        key={link.to}
                        to={link.to}
                        onClick={closeMenu}
                        className={({ isActive }) =>
                          cn(
                            "block rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-foreground/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                            isActive ? "text-gold" : "text-foreground/85 hover:text-gold"
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    ))}
                  </div>
                ) : null}
              </motion.div>
              <Link
                to="/wishlist"
                onClick={closeMenu}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-[0.8rem] tracking-[0.12em] text-foreground/85 transition-colors hover:bg-foreground/[0.05] hover:text-gold"
              >
                <Heart aria-hidden="true" className="h-4 w-4" />
                WISHLIST
                {wishlist.count > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.62rem] font-semibold tabular-nums text-[#17130a]">
                    {wishlist.count}
                  </span>
                ) : null}
              </Link>
              <Link
                to="/compare"
                onClick={closeMenu}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-[0.8rem] tracking-[0.12em] text-foreground/85 transition-colors hover:bg-foreground/[0.05] hover:text-gold"
              >
                <GitCompareArrows aria-hidden="true" className="h-4 w-4" />
                COMPARE
                {compare.count > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.62rem] font-semibold tabular-nums text-[#17130a]">
                    {compare.count}
                  </span>
                ) : null}
              </Link>
              <Link
                to="/contact"
                onClick={closeMenu}
                className={cn(
                  buttonVariants({ variant: "outline", size: "md" }),
                  "mt-3 w-full"
                )}
              >
                <WhatsAppIcon className="h-4 w-4" />
                CONTACT US
              </Link>
              <a
                href={phoneHref}
                onClick={closeMenu}
                className="mt-2 inline-flex items-center gap-2 rounded-xl px-3 py-3 text-base text-gold"
              >
                <Phone aria-hidden="true" className="h-4 w-4" />
                {phone}
              </a>
              <a
                href={whatsappHref(undefined, whatsappNumber)}
                target="_blank"
                rel="noreferrer"
                onClick={closeMenu}
                className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-base text-gold"
              >
                <WhatsAppIcon className="h-4 w-4" />
                WhatsApp
              </a>
            </motion.nav>
              <p className="border-t border-white/10 px-5 py-4 text-xs text-muted">
                RCB Motors — Curated Luxury Automobiles
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
