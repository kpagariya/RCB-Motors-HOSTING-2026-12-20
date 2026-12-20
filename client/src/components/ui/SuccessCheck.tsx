import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { cn } from "../../lib/utils";

export interface SuccessCheckProps {
  className?: string;
}

/**
 * Animated success tick for form confirmations: a short spring scale/rotate
 * settle (transform/opacity only), instant under reduced motion.
 */
export function SuccessCheck({ className }: SuccessCheckProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return (
      <CheckCircle2
        aria-hidden="true"
        className={cn("h-10 w-10 text-gold [filter:drop-shadow(0_0_10px_rgb(212_169_60/0.4))]", className)}
      />
    );
  }

  return (
    <motion.span
      aria-hidden="true"
      className="inline-flex"
      initial={{ scale: 0.55, opacity: 0, rotate: -8 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
    >
      <CheckCircle2
        className={cn("h-10 w-10 text-gold [filter:drop-shadow(0_0_10px_rgb(212_169_60/0.4))]", className)}
      />
    </motion.span>
  );
}
