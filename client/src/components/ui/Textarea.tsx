import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

/**
 * Textarea with the same floating label + animated validation as Input.
 * Shared by the public lead forms; admin free-text areas keep their plain
 * labels (admin gets subtle transitions only).
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, wrapperClassName, label, hint, error, id, placeholder, rows = 4, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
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
    const describedBy = [supportText ? `${textareaId}-hint` : null, error ? `${textareaId}-error` : null]
      .filter(Boolean)
      .join(" ");

    const field = (
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        placeholder={label ? " " : placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "w-full resize-y rounded-xl border border-line/15 bg-surface-raised px-4 py-3 text-sm text-foreground transition-colors focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20 disabled:cursor-not-allowed disabled:opacity-60",
          label ? "placeholder:text-transparent" : "placeholder:text-muted/70",
          error && "border-red-500/60 focus:border-red-500 focus:ring-red-500/20",
          className
        )}
        {...props}
      />
    );

    return (
      <div className={cn("flex w-full flex-col", wrapperClassName)}>
        {label ? (
          <div className="floating-field floating-field--multiline">
            {field}
            <label htmlFor={textareaId} className="floating-label text-sm text-muted">
              {label}
            </label>
          </div>
        ) : (
          field
        )}
        {supportText || error ? (
          <div className="mt-1.5 min-h-4">
            {supportText ? (
              <p id={`${textareaId}-hint`} className="text-xs leading-4 text-muted">
                {supportText}
              </p>
            ) : null}
            {error ? (
              <p
                id={`${textareaId}-error`}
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

Textarea.displayName = "Textarea";
