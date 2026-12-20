import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Scrolls to top on route change and to the anchored section when a hash is present. */
export function ScrollToHash() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return;
    }

    const id = decodeURIComponent(hash.slice(1));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const headerOffset = 76;
    let attempts = 0;
    let timer: number | undefined;

    // The target section may render only after its API data arrives (for
    // example /our-standard redirecting to /about#promise), so retry briefly.
    const tryScroll = () => {
      const target = document.getElementById(id);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
        return;
      }
      attempts += 1;
      if (attempts < 30) {
        timer = window.setTimeout(tryScroll, 100);
      }
    };
    tryScroll();

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [pathname, hash]);

  return null;
}
