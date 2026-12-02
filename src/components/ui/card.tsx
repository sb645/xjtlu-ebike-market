import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const cardVariants = cva("flex flex-col rounded-2xl border text-ink", {
  variants: {
    variant: {
      /** Specular white card with a hairline border and a soft Midnight-tinted lift. */
      default:
        "border-border/80 bg-surface shadow-[0_1px_2px_rgba(1,5,68,0.04),0_8px_24px_-12px_rgba(1,5,68,0.08)]",
      /** Hover-elevating card for clickable tiles. */
      interactive: [
        "border-border/80 bg-surface shadow-[0_1px_2px_rgba(1,5,68,0.04),0_8px_24px_-12px_rgba(1,5,68,0.08)]",
        "transition-[transform,box-shadow,border-color] duration-300 ease-out",
        "hover:-translate-y-0.5 hover:border-iris/20 hover:shadow-[0_1px_2px_rgba(1,5,68,0.05),0_18px_40px_-18px_rgba(109,40,217,0.35)]",
        "motion-reduce:hover:translate-y-0",
      ],
      /** Dark XJTLU Midnight showcase surface with an inner hairline highlight. */
      showcase:
        "border-white/10 bg-brand text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_24px_60px_-28px_rgba(1,5,68,0.65)]",
      /** Borderless inset panel on the canvas. */
      flat: "border-border/70 bg-canvas/70 shadow-none",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface CardProps extends ComponentProps<"div">, VariantProps<typeof cardVariants> {}

/** Surface container. `data-slot="card"` is a stable test/automation hook. */
export function Card({ className, variant, ...props }: CardProps) {
  return <div data-slot="card" className={cn(cardVariants({ variant }), className)} {...props} />;
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1 px-5 pt-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      data-slot="card-title"
      className={cn("text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm leading-relaxed text-muted", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center gap-2 rounded-b-2xl border-t border-border/70 bg-canvas/40 px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}
