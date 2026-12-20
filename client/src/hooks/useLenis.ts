import { useEffect } from "react";

interface LenisInstance {
  start: () => void;
  stop: () => void;
  destroy: () => void;
}

let activeLenis: LenisInstance | null = null;
let lockCount = 0;

/**
 * Stop the page-level smooth scroll while a drawer/modal/lightbox is open.
 * Lenis ignores `body { overflow: hidden }`, so without this the page keeps
 * scrolling behind overlays. Calls are counted so overlapping locks (e.g. a
 * modal over a menu) only restart scrolling when the last one closes.
 */
export function lockPageScroll() {
  lockCount += 1;
  activeLenis?.stop();
}

export function unlockPageScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) activeLenis?.start();
}

/**
 * Decide, per wheel/touch gesture, whether Lenis should ignore it and let
 * the browser scroll the element under the cursor natively.
 *
 * Walks the event path from the target outward. The first ancestor that can
 * actually scroll in the gesture direction (a nested panel, a textarea, a
 * horizontal strip…) wins and the gesture is left native. When every inner
 * scroller is at its limit in that direction, Lenis takes over and scrolls
 * the page — so hovering a sidebar never dead-ends the wheel, and the page
 * never scrolls while an inner panel still can. Returning false makes
 * Lenis skip the event entirely (no preventDefault); returning true lets
 * its normal handling run (smooth page scroll, or blocked while stopped).
 */
function shouldLetInnerScroll(deltaX: number, deltaY: number, event: Event): boolean {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  for (const node of path) {
    if (!(node instanceof HTMLElement)) continue;
    if (node === document.documentElement) break;

    const canScroll =
      (deltaY < 0 && node.scrollTop > 0) ||
      (deltaY > 0 && node.scrollTop < node.scrollHeight - node.clientHeight - 1) ||
      (deltaX < 0 && node.scrollLeft > 0) ||
      (deltaX > 0 && node.scrollLeft < node.scrollWidth - node.clientWidth - 1);
    if (!canScroll) continue;

    // Metrics alone can lie (e.g. overflow:hidden with transformed content),
    // so confirm the axis is really scrollable — unless the element is an
    // explicitly marked nested scroller or a native form control.
    const marked =
      node.hasAttribute("data-nested-scroll") || node.tagName === "TEXTAREA" || node.tagName === "SELECT";
    if (marked) return false;

    const style = window.getComputedStyle(node);
    const upDown =
      deltaY !== 0 && (style.overflowY === "auto" || style.overflowY === "scroll" || style.overflowY === "overlay");
    const leftRight =
      deltaX !== 0 && (style.overflowX === "auto" || style.overflowX === "scroll" || style.overflowX === "overlay");
    if (upDown || leftRight) return false;
  }
  return true;
}

/**
 * Smooth scrolling, intentionally disabled for prefers-reduced-motion
 * users. Lenis is dynamically imported so it never blocks first paint.
 *
 * Nested scroll containers should carry `data-nested-scroll` (thin gold
 * scrollbar styling). We deliberately do NOT use Lenis' built-in
 * `data-lenis-prevent`: it traps the wheel over the container even at its
 * scroll limits. The virtualScroll hook above routes each gesture to the
 * inner scroller only while it can move, then hands over to the page.
 */
export function useLenis() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    let cancelled = false;
    let frame = 0;
    let instance: LenisInstance | null = null;

    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({
        lerp: 0.09,
        smoothWheel: true,
        wheelMultiplier: 0.9,
        virtualScroll: ({ deltaX, deltaY, event }) => shouldLetInnerScroll(deltaX, deltaY, event)
      });
      instance = lenis;
      activeLenis = lenis;
      if (lockCount > 0) lenis.stop();
      const raf = (time: number) => {
        lenis.raf(time);
        frame = requestAnimationFrame(raf);
      };
      frame = requestAnimationFrame(raf);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (activeLenis === instance) activeLenis = null;
      lockCount = 0;
      instance?.destroy();
    };
  }, []);
}
