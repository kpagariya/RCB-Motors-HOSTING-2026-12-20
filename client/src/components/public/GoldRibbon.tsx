import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useEffect, useId } from "react";
import { EASE_OUT } from "../motion/motion";
import { cn } from "../../lib/utils";

export interface GoldRibbonProps {
  className?: string;
  /** Draw the strokes in on mount (hero use). Static otherwise. */
  draw?: boolean;
}

/**
 * Slim gold light-streak ribbons: thin gradient curves, decorative only.
 * The draw-in runs once on mount and is skipped under reduced motion, so
 * the ribbon rests at full opacity for those users. Gradient ids are
 * uniquified per instance because heroes and the footer share a page.
 */
export function GoldRibbon({ className, draw = false }: GoldRibbonProps) {
  const reduceMotion = useReducedMotion();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradientId = `gold-ribbon-${rawId}`;
  const shouldDraw = draw && !reduceMotion;
  const progress = useMotionValue(0);

  useEffect(() => {
    if (!shouldDraw) return;
    const controls = animate(progress, 1, { duration: 1.6, delay: 0.3, ease: EASE_OUT });
    return () => controls.stop();
  }, [progress, shouldDraw]);

  const paths = [
    "M-10 176 C 140 132, 300 168, 430 96 S 560 30, 640 44",
    "M-10 196 C 160 158, 320 190, 460 118 S 580 58, 640 70",
    "M-10 152 C 130 104, 290 142, 420 72 S 550 8, 640 20"
  ];

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 640 220"
      preserveAspectRatio="none"
      className={cn("pointer-events-none select-none", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F1D98A" stopOpacity="0.15" />
          <stop offset="38%" stopColor="#F1D98A" stopOpacity="0.85" />
          <stop offset="62%" stopColor="#D4A93C" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#8E6B1A" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      {paths.map((d, index) =>
        shouldDraw ? (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={index === 1 ? 1.75 : 1.1}
            strokeLinecap="round"
            style={{ pathLength: progress }}
          />
        ) : (
          <path
            key={d}
            d={d}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={index === 1 ? 1.75 : 1.1}
            strokeLinecap="round"
          />
        )
      )}
    </svg>
  );
}
