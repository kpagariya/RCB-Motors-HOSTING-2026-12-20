import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface SectionProps {
  id?: string;
  eyebrow?: string;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

export function Section({
  id,
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
  contentClassName
}: SectionProps) {
  const hasHeading = eyebrow || title || description || actions;

  return (
    <section id={id} className={cn("py-20 sm:py-24 lg:py-28", className)}>
      <div className="container-shell">
        {hasHeading ? (
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
              {title ? (
                <h2 className="mt-3 text-[clamp(2rem,4.4vw,3.6rem)] leading-[1.04]">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-[1.05rem]">
                  {description}
                </p>
              ) : null}
            </div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
          </div>
        ) : null}
        <div className={cn(hasHeading ? "mt-12 sm:mt-16" : "", contentClassName)}>
          {children}
        </div>
      </div>
    </section>
  );
}
