import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
  children,
  className
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-line/20 bg-surface/45 px-5 py-12 text-center sm:px-8",
        className
      )}
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/25 bg-gold/[0.07] text-gold">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
      <h3 className="mt-5 font-serif text-2xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{description}</p>
      {children ? <div className="mt-6">{children}</div> : null}
    </div>
  );
}
