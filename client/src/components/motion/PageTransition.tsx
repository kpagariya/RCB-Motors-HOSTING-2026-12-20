import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { EASE_OUT } from "./motion";

export interface PageTransitionProps {
  children: ReactNode;
  /** Admin: opacity only, faster. Public: a short rise with the fade. */
  subtle?: boolean;
}

/**
 * Keyed route transition around an <Outlet/>.
 *
 * Transform/opacity only and deliberately short (0.18–0.28s) so pages feel
 * responsive on a mid-range phone. Query-string changes (collection
 * filters) reuse the same pathname key, so filtering never replays the
 * page transition. Reduced-motion users get an instant swap.
 */
export function PageTransition({ children, subtle = false }: PageTransitionProps) {
  const { pathname } = useLocation();
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: subtle ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: subtle ? 0 : -6 }}
        transition={{ duration: subtle ? 0.18 : 0.28, ease: EASE_OUT }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
