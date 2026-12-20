import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.16em]",
  {
    variants: {
      variant: {
        gold: "border-gold/35 bg-gold/12 text-gold",
        outline: "border-line/20 bg-transparent text-foreground/75",
        muted: "border-transparent bg-foreground/[0.06] text-muted",
        success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        danger: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
        warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
      }
    },
    defaultVariants: { variant: "gold" }
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
