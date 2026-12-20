import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

/**
 * Text field with a floating label and animated validation.
 *
 * The label rests over the field (taking the placeholder's place) and
 * floats into a notch on the top border when the field is focused or has
 * a value — transform/color only, driven by `.floating-field` CSS using
 * `:placeholder-shown`, so controlled and uncontrolled inputs both work.
 * A caller placeholder that adds information beyond the label is kept as
 * the hint line beneath the field.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, wrapperClassName, label, hint, error, id, placeholder, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const placeholderHint =
      !hint &&
      !error &&
      placeholder &&
      placeholder.trim() &&
      label &&
      placeholder.trim().toLowerCase() !== label.trim().toLowerCase()
        ? placeholder
        : null;
    const supportText = error ? null : (hint ?? placeholderHint);
    const describedBy = [supportText ? `${inputId}-hint` : null, error ? `${inputId}-error` : null]
      .filter(Boolean)
      .join(" ");

    const field = (
      <input
        ref={ref}
        id={inputId}
        placeholder={label ? " " : placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-12 w-full rounded-xl border border-line/15 bg-surface-raised px-4 pt-1 text-sm text-foreground transition-colors focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20 disabled:cursor-not-allowed disabled:opacity-60",
          label ? "placeholder:text-transparent" : "placeholder:text-muted/70",
          error && "animate-field-shake border-red-500/60 focus:border-red-500 focus:ring-red-500/20 motion-reduce:animate-none",
          className
        )}
        {...props}
      />
    );

    return (
      <div className={cn("flex w-full flex-col", wrapperClassName)}>
        {label ? (
          <div className="floating-field">
            {field}
            <label
              htmlFor={inputId}
              className="floating-label text-sm text-muted"
            >
              {label}
            </label>
          </div>
        ) : (
          field
        )}
        {supportText || error ? (
          <div className="mt-1.5 min-h-4">
            {supportText ? (
              <p id={`${inputId}-hint`} className="text-xs leading-4 text-muted">
                {supportText}
              </p>
            ) : null}
            {error ? (
              <p
                id={`${inputId}-error`}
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

Input.displayName = "Input";
