import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { formatIndianNumber } from "../../lib/format";
import { EASE_OUT } from "./motion";

export interface CountUpProps {
  /** Final (real) value. Zero renders immediately with no animation. */
  value: number;
  duration?: number;
  className?: string;
  format?: (value: number) => string;
}

/**
 * Counts up to a real measured value when scrolled into view.
 *
 * The count starts part-way to the target (never from a misleading 0) and
 * renders through a MotionValue, so ticks update the DOM transform/text
 * without re-rendering React. Under prefers-reduced-motion the final
 * value is shown instantly. Screen readers get the final value only.
 */
export function CountUp({ value, duration = 1.4, className, format = formatIndianNumber }: CountUpProps) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const instant = reduceMotion || value <= 0;
  const mv = useMotionValue(instant ? value : Math.max(1, Math.round(value * 0.35)));
  const formatted = useTransform(mv, (current) => format(Math.round(current)));

  useEffect(() => {
    if (instant) {
      mv.set(value);
      return;
    }
    if (!inView) return;
    const controls = animate(mv, value, { duration, ease: EASE_OUT });
    return () => controls.stop();
  }, [inView, instant, mv, value, duration]);

  if (value <= 0) {
    return (
      <span ref={ref} className={className}>
        {format(value)}
      </span>
    );
  }

  return (
    <>
      <span className="sr-only">{format(value)}</span>
      <motion.span ref={ref} aria-hidden="true" className={className}>
        {formatted}
      </motion.span>
    </>
  );
}
