import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { type MouseEvent, type ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface MagneticProps {
  children: ReactNode;
  className?: string;
  /** Maximum travel in pixels. Kept tiny so nothing overlaps neighbours. */
  strength?: number;
}

/**
 * Eases its child a few pixels toward the cursor (desktop pointers only).
 *
 * Motion is transform-only via a springed MotionValue, so the layout box
 * never changes. Disabled for touch/coarse pointers and under
 * prefers-reduced-motion.
 */
export function Magnetic({ children, className, strength = 5 }: MagneticProps) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 180, damping: 16, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 180, damping: 16, mass: 0.4 });

  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    if (typeof window !== "undefined" && !window.matchMedia("(pointer: fine)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetX = event.clientX - (rect.left + rect.width / 2);
    const offsetY = event.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-strength, Math.min(strength, offsetX * 0.18)));
    y.set(Math.max(-strength, Math.min(strength, offsetY * 0.28)));
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      className={cn("inline-block", className)}
      style={{ x: springX, y: springY }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}
