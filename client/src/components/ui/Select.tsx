import { ChevronDown } from "lucide-react";
import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, label, hint, error, id, children, ...props }, ref) => {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    const describedBy = [hint ? `${selectId}-hint` : null, error ? `${selectId}-error` : null]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={cn("flex w-full flex-col gap-2", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={selectId}
            className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-muted"
          >
            {label}
          </label>
        ) : null}
        <div className="group relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            className={cn(
              "[background-image:none] h-12 w-full cursor-pointer appearance-none rounded-xl border border-line/15 bg-surface-raised/70 pl-4 pr-12 text-sm font-medium text-foreground shadow-sm transition-[border-color,box-shadow,background-color] duration-200 hover:border-gold/50 hover:bg-surface-raised hover:shadow-md focus:border-gold/70 focus:outline-none focus:ring-2 focus:ring-gold/25 disabled:cursor-not-allowed disabled:opacity-60",
              error && "border-red-500/60 focus:border-red-500 focus:ring-red-500/20",
              className
            )}
            {...props}
          >
            {children}
          </select>
          <span
            aria-hidden="true"
            className="select-chevron pointer-events-none absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full border border-gold/45 bg-gold/10 text-gold transition-[background-color,border-color] duration-200 group-hover:border-gold/70 group-hover:bg-gold/20 group-focus-within:border-gold group-focus-within:bg-gold/25"
          >
            <ChevronDown className="h-4 w-4 transition-transform duration-200 motion-reduce:transition-none" />
          </span>
        </div>
        {hint || error ? (
          <div className="min-h-4">
            {hint && !error ? (
              <p id={`${selectId}-hint`} className="text-xs leading-4 text-muted">
                {hint}
              </p>
            ) : null}
            {error ? (
              <p
                id={`${selectId}-error`}
                role="alert"
                className="animate-field-in text-xs leading-4 text-red-600 motion-reduce:animate-none dark:text-red-400"
              >
                {error}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }
);

Select.displayName = "Select";
