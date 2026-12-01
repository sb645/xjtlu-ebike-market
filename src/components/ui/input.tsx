import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared field chrome. Error state is driven by `aria-invalid="true"` so the
 * visual state and the accessibility tree can never drift apart.
 */
const fieldBaseClass = cn(
  "w-full min-w-0 rounded-lg border border-border bg-surface text-sm text-ink",
  "placeholder:text-muted/70 transition-colors",
  "hover:border-muted/40",
  "focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand/25",
  "disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-60",
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:border-danger aria-[invalid=true]:focus-visible:outline-danger/25",
);

export function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldBaseClass, "h-10 px-3", className)}
      {...props}
    />
  );
}

export function Textarea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={rows}
      data-slot="textarea"
      className={cn(fieldBaseClass, "min-h-20 px-3 py-2 leading-relaxed", className)}
      {...props}
    />
  );
}

/** Native select (best mobile UX + zero JS) with a consistent chevron. */
export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative w-full min-w-0">
      <select
        data-slot="select"
        className={cn(fieldBaseClass, "h-10 appearance-none pr-9 pl-3", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

export interface LabelProps extends ComponentProps<"label"> {
  /** Append a red asterisk (visual only; still set `required` on the control). */
  required?: boolean;
}

export function Label({ className, required = false, children, ...props }: LabelProps) {
  return (
    <label
      data-slot="label"
      className={cn("inline-flex items-center gap-1 text-sm font-medium text-ink", className)}
      {...props}
    >
      {children}
      {required ? (
        <span aria-hidden="true" className="text-danger">
          *
        </span>
      ) : null}
    </label>
  );
}

export interface FieldErrorProps extends ComponentProps<"p"> {
  /** A single message or the array form returned in `fieldErrors`. */
  message?: string | readonly string[] | null;
}

/**
 * Inline validation message. Give it an `id` and reference it from the control
 * via `aria-describedby` together with `aria-invalid`.
 */
export function FieldError({ className, message, children, ...props }: FieldErrorProps) {
  const text = Array.isArray(message) ? message.join("；") : (message ?? undefined);
  const content = children ?? text;
  if (!content) return null;

  return (
    <p
      role="alert"
      data-slot="field-error"
      className={cn("text-xs leading-5 text-danger", className)}
      {...props}
    >
      {content}
    </p>
  );
}
