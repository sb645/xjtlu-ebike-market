import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared focus ring: a 2px Royal Iris outline offset from the element so it
 * stays visible on Silk Alabaster (#f7f6fb) and white (#ffffff) surfaces.
 * Dark Midnight surfaces override it with `focus-visible:outline-white`.
 */
export const focusRingClass =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris";

const buttonCva = cva(
  [
    "relative isolate inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-medium",
    "transition-[transform,box-shadow,background-color,border-color,color,opacity] duration-200 ease-out select-none",
    "active:scale-[0.98] motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    focusRingClass,
  ],
  {
    variants: {
      variant: {
        /** Midnight Navy with a specular top highlight and a hover shine sweep. */
        primary: [
          "xj-shine bg-[linear-gradient(180deg,#121a78_0%,#010544_100%)] text-white",
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_1px_2px_rgba(1,5,68,0.28),0_6px_16px_-6px_rgba(1,5,68,0.45)]",
          "hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_1px_2px_rgba(1,5,68,0.3),0_10px_24px_-8px_rgba(109,40,217,0.55)]",
        ],
        secondary:
          "border border-border bg-surface text-ink shadow-[0_1px_2px_rgba(1,5,68,0.05)] hover:border-iris/25 hover:bg-canvas",
        outline:
          "border border-border bg-surface/80 text-ink shadow-[0_1px_2px_rgba(1,5,68,0.04)] hover:border-iris/35 hover:bg-surface hover:text-brand hover:shadow-[0_4px_14px_-6px_rgba(109,40,217,0.3)]",
        ghost: "text-muted hover:bg-brand/[0.05] hover:text-ink",
        danger:
          "bg-danger text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_1px_2px_rgba(190,18,60,0.3)] hover:bg-danger/90 focus-visible:outline-danger",
        /** White CTA for dark Midnight canvases. */
        light: [
          "xj-shine bg-white text-brand shadow-[0_1px_2px_rgba(0,0,0,0.2),0_10px_30px_-10px_rgba(206,87,193,0.65)]",
          "hover:shadow-[0_1px_2px_rgba(0,0,0,0.2),0_14px_36px_-10px_rgba(206,87,193,0.85)] focus-visible:outline-white",
        ],
        /** Frosted translucent action for dark Midnight canvases. */
        glass:
          "border border-white/20 bg-white/[0.08] text-white backdrop-blur-md hover:border-white/35 hover:bg-white/[0.14] focus-visible:outline-white",
      },
      size: {
        sm: "h-8 rounded-[9px] px-3 text-xs [&_svg]:size-3.5",
        md: "h-10 rounded-[10px] px-4 text-sm [&_svg]:size-4",
        lg: "h-12 rounded-xl px-6 text-[15px] [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonVariantOptions = VariantProps<typeof buttonCva>;

/**
 * Class recipe shared by `<Button>` and button-styled `<Link>`s. Conflicting
 * utilities (e.g. the variant focus outline vs. the base one) are merged so the
 * variant always wins, even when the recipe is used without `cn()`.
 */
export function buttonVariants(options?: ButtonVariantOptions): string {
  return cn(buttonCva(options));
}

export interface ButtonProps extends ComponentProps<"button">, ButtonVariantOptions {
  /** Show an inline spinner, set `aria-busy` and block further clicks. */
  loading?: boolean;
  /** Optional text announced/shown while loading (defaults to children). */
  loadingText?: string;
}

/**
 * Primary action component.
 * `loading` disables the button and keeps its width stable by rendering the
 * spinner in front of the original label. Press feedback is a 2% tactile
 * scale (disabled under `prefers-reduced-motion`).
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
      className={cn(buttonCva({ variant, size }), className)}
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
