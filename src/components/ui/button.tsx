import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared focus ring: a 2px brand outline offset from the element so it stays
 * visible on both canvas (#f8fafc) and surface (#ffffff) backgrounds.
 */
export const focusRingClass =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium",
    "transition-colors duration-150 select-none",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    focusRingClass,
  ],
  {
    variants: {
      variant: {
        primary: "bg-brand text-white shadow-sm hover:bg-brand-hover",
        secondary: "bg-canvas text-ink border border-border hover:bg-border/60",
        outline:
          "border border-border bg-surface text-ink hover:border-brand/40 hover:text-brand",
        ghost: "text-muted hover:bg-canvas hover:text-ink",
        danger:
          "bg-danger text-white shadow-sm hover:bg-danger/90 focus-visible:outline-danger",
      },
      size: {
        sm: "h-8 px-3 text-xs [&_svg]:size-3.5",
        md: "h-10 px-4 text-sm [&_svg]:size-4",
        lg: "h-12 px-6 text-base [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  /** Show an inline spinner, set `aria-busy` and block further clicks. */
  loading?: boolean;
  /** Optional text announced/shown while loading (defaults to children). */
  loadingText?: string;
}

/**
 * Primary action component.
 * `loading` disables the button and keeps its width stable by rendering the
 * spinner in front of the original label.
 */
export function Button({
  className,
  variant,
  size,
  loading = false,
  loadingText,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading ? "" : undefined}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
