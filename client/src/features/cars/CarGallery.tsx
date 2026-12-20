import {
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { EASE_OUT } from "../../components/motion/motion";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { lockPageScroll, unlockPageScroll } from "../../hooks/useLenis";
import { cn } from "../../lib/utils";

export interface GalleryImage {
  id: string;
  url: string;
  thumbnailUrl: string;
  alt: string;
}

function Fallback() {
  return (
    <div className="grid aspect-[4/3] w-full place-items-center bg-surface-raised">
      <img src="/brand/logo-on-light.png" alt="RCB Motors" width={1500} height={529} className="h-16 w-auto opacity-60 dark:hidden" />
      <img src="/brand/logo-on-dark.png" alt="RCB Motors" width={1500} height={529} className="hidden h-16 w-auto opacity-60 dark:block" />
    </div>
  );
}

/**
 * Photo gallery with directional main-image transitions, a layout-animated
 * thumbnail ring, and a lightbox whose zoom is transform-only. All motion
 * is opacity/transform and collapses under prefers-reduced-motion.
 */
export function CarGallery({ images, title }: { images: GalleryImage[]; title: string }) {
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);
  const [lightbox, setLightbox] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const lightboxRef = useRef<HTMLDivElement>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  // Trap Tab inside the lightbox and return focus to the photo that opened it.
  useFocusTrap(lightbox, lightboxRef, {
    initialFocusRef: lightboxCloseRef,
    onEscape: () => setLightbox(false)
  });

  const count = images.length;
  const goTo = useCallback(
    (next: number, dir: number) => {
      if (count === 0) return;
      setDirection(dir >= 0 ? 1 : -1);
      setActive(((next % count) + count) % count);
      setZoomed(false);
    },
    [count]
  );
  const go = useCallback(
    (next: number) => goTo(next, next >= active ? 1 : -1),
    [active, goTo]
  );
  const prev = useCallback(() => goTo(active - 1, -1), [active, goTo]);
  const next = useCallback(() => goTo(active + 1, 1), [active, goTo]);

  useEffect(() => {
    setActive(0);
    setDirection(1);
    setLightbox(false);
    setZoomed(false);
  }, [title]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      else if (event.key === "ArrowLeft") prev();
      else if (event.key === "ArrowRight") next();
      else if (event.key === "+" || event.key === "=") setZoomed(true);
      else if (event.key === "-") setZoomed(false);
      else if (event.key === "0") setZoomed(false);
    };
    document.addEventListener("keydown", onKey);
    lockPageScroll();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      unlockPageScroll();
    };
  }, [lightbox, next, prev]);

  const onTouchStart = (event: TouchEvent) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (delta > 40) prev();
    else if (delta < -40) next();
  };

  if (count === 0) {
    return (
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface">
        <Fallback />
      </div>
    );
  }

  const current = images[active] ?? images[0]!;

  const navButtonClass =
    "absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-gold/30 bg-black/55 text-white backdrop-blur transition-[transform,border-color,color] duration-200 hover:border-gold/60 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100";

  return (
    <div>
      <div
        className="luxury-inset group relative aspect-[4/3] overflow-hidden rounded-2xl border border-gold/20 bg-surface shadow-lift outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${title} photos. Use the arrow keys, swipe, or the buttons to browse.`}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") prev();
          else if (event.key === "ArrowRight") next();
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <AnimatePresence initial={false} custom={direction}>
          <motion.button
            key={current.id}
            type="button"
            onClick={() => setLightbox(true)}
            aria-label={`Open photo ${active + 1} of ${count} in fullscreen view`}
            className="absolute inset-0 block h-full w-full cursor-zoom-in focus-visible:outline-none"
            initial={{
              opacity: 0,
              x: reduceMotion ? 0 : 28 * direction,
              scale: reduceMotion ? 1 : 1.02
            }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: reduceMotion ? 0 : -18 * direction }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <img
              src={current.url}
              srcSet={
                current.thumbnailUrl && current.thumbnailUrl !== current.url
                  ? `${current.thumbnailUrl} 640w, ${current.url} 1600w`
                  : undefined
              }
              sizes="(min-width: 1024px) 55vw, 100vw"
              width={1200}
              height={900}
              alt={current.alt || title}
              fetchPriority="high"
              decoding="async"
              draggable={false}
              className="h-full w-full object-cover"
            />
          </motion.button>
        </AnimatePresence>

        {count > 1 ? (
          <>
            <button type="button" onClick={prev} aria-label="Previous photo" className={cn(navButtonClass, "left-3")}>
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button type="button" onClick={next} aria-label="Next photo" className={cn(navButtonClass, "right-3")}>
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 left-3 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[0.68rem] tabular-nums text-white backdrop-blur">
              {active + 1} / {count}
            </span>
          </>
        ) : null}
        <button
          type="button"
          onClick={() => setLightbox(true)}
          aria-label="Open fullscreen gallery"
          className="absolute bottom-3 right-3 z-10 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition-[transform,border-color,color] duration-200 hover:border-gold/50 hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          <Expand aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {count > 1 ? (
        <div data-nested-scroll className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Photo thumbnails">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => go(index)}
              aria-label={`View photo ${index + 1}`}
              aria-pressed={active === index}
              className={cn(
                "relative shrink-0 overflow-hidden rounded-lg border transition-[transform,border-color] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100",
                active === index ? "border-gold" : "border-white/10 hover:border-gold/40"
              )}
            >
              <img
                src={image.thumbnailUrl || image.url}
                alt=""
                width={320}
                height={240}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-16 w-20 object-cover transition-transform duration-300 ease-out hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100"
              />
              {active === index && !reduceMotion ? (
                <motion.span
                  layoutId="rcb-gallery-thumb-ring"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-inset ring-gold"
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      <AnimatePresence>
        {lightbox ? (
          <motion.div
            ref={lightboxRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${title} — fullscreen photo viewer`}
            data-nested-scroll
            className="fixed inset-0 z-[80] flex flex-col bg-black/95 backdrop-blur-xl"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
              <p className="text-sm tabular-nums text-white/80" aria-live="polite">
                {active + 1} / {count}
                <span className="ml-3 hidden sm:inline">{current.alt || title}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((value) => !value)}
                  aria-pressed={zoomed}
                  aria-label={zoomed ? "Zoom out" : "Zoom in"}
                  className="grid h-11 w-11 place-items-center rounded-full border border-gold/35 bg-white/[0.04] transition-[transform,border-color,color] duration-200 hover:border-gold hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  {zoomed ? (
                    <ZoomOut aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <ZoomIn aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
                <button
                  ref={lightboxCloseRef}
                  type="button"
                  onClick={() => setLightbox(false)}
                  aria-label="Close fullscreen gallery"
                  className="grid h-11 w-11 place-items-center rounded-full border border-gold/35 bg-white/[0.04] transition-[transform,border-color,color] duration-200 hover:border-gold hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6">
              <button
                type="button"
                onClick={() => setZoomed((value) => !value)}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
                className={cn(
                  "block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80",
                  zoomed ? "cursor-zoom-out" : "cursor-zoom-in"
                )}
              >
                <img
                  key={current.id}
                  src={current.url}
                  width={1600}
                  height={1200}
                  alt={current.alt || title}
                  draggable={false}
                  className={cn(
                    "animate-gallery-in h-auto max-h-[78vh] w-auto max-w-full object-contain transition-transform duration-300 ease-out will-change-transform motion-reduce:animate-none motion-reduce:transition-none",
                    zoomed ? "scale-[1.65]" : "scale-100"
                  )}
                />
              </button>

              {count > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={prev}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/50 text-white transition-[transform,border-color,color] duration-200 hover:border-gold hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
                  >
                    <ChevronLeft aria-hidden="true" className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/50 text-white transition-[transform,border-color,color] duration-200 hover:border-gold hover:text-gold active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 motion-reduce:transition-none motion-reduce:active:scale-100"
                  >
                    <ChevronRight aria-hidden="true" className="h-5 w-5" />
                  </button>
                </>
              ) : null}
            </div>
            <p className="pb-4 text-center text-xs text-white/60">
              Arrow keys to browse · + / − to zoom · Esc to close
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
