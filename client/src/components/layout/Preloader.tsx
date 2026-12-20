import { useEffect, useState } from "react";
import { cn } from "../../lib/utils";

const SEEN_KEY = "rcb-preloader-seen";

function shouldSkip(): boolean {
  try {
    if (window.localStorage.getItem(SEEN_KEY)) return true;
  } catch {
    // Storage unavailable — still show briefly, once per load.
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Branded full-screen preloader. Shows only on the first visit in this
 * browser and never under prefers-reduced-motion. There is no artificial
 * delay beyond a short fade.
 */
export function Preloader() {
  const [phase, setPhase] = useState<"show" | "fade" | "done">(() =>
    shouldSkip() ? "done" : "show"
  );

  useEffect(() => {
    if (phase === "done") return;
    const fadeTimer = window.setTimeout(() => setPhase("fade"), 450);
    const doneTimer = window.setTimeout(() => {
      setPhase("done");
      try {
        window.localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // Ignore unavailable storage.
      }
    }, 800);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 z-[100] grid place-items-center bg-[#0A0A0B] transition-opacity duration-300",
        phase === "fade" ? "opacity-0" : "opacity-100"
      )}
    >
      <img
        src="/brand/logo-on-dark.png"
        alt="RCB Motors"
        width={1500}
        height={529}
        className="animate-preloader-in h-20 w-auto max-w-[84vw] motion-reduce:animate-none sm:h-28"
      />
    </div>
  );
}
