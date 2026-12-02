import type {
  ActiveRole,
  ModerationStatus,
  ReservationStatus,
  VehicleStatus,
} from "@prisma/client";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import {
  MODERATION_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  VEHICLE_STATUS_LABELS,
} from "@/lib/constants/xjtlu";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 [&_svg]:size-3",
  {
    variants: {
      variant: {
        neutral: "border-border bg-canvas text-muted",
        brand: "border-brand/12 bg-brand/[0.06] text-brand",
        accent: "border-accent/25 bg-accent/10 text-accent-strong",
        orchid: "border-orchid/25 bg-orchid/10 text-orchid-strong",
        iris: "border-iris/20 bg-iris/[0.07] text-iris",
        warning: "border-warning/25 bg-warning/8 text-warning",
        danger: "border-danger/20 bg-danger/8 text-danger",
        outline: "border-border bg-surface text-ink",
        /** Solid Midnight pill for featured / admin emphasis. */
        midnight: "border-transparent bg-brand text-white",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export interface BadgeProps extends ComponentProps<"span">, VariantProps<typeof badgeVariants> {
  /** Render a leading status dot (useful in dense tables). */
  dot?: boolean;
  /** Animate the leading dot with a soft "live" ping (implies `dot`). */
  pulse?: boolean;
}

export function Badge({
  className,
  variant,
  dot = false,
  pulse = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {pulse ? (
        <span aria-hidden="true" className="relative inline-flex size-1.5 shrink-0">
          <span className="absolute inset-0 rounded-full bg-current opacity-60 animate-live-ping motion-reduce:animate-none" />
          <span className="relative inline-flex size-1.5 rounded-full bg-current" />
        </span>
      ) : dot ? (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      ) : null}
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                          Business semantic badges                          */
/* -------------------------------------------------------------------------- */

const ROLE_LABELS: Record<ActiveRole, string> = {
  BUYER: "买家视角",
  SELLER: "卖家视角",
  ADMIN: "管理员",
};

const ROLE_VARIANTS: Record<ActiveRole, BadgeVariant> = {
  BUYER: "brand",
  SELLER: "orchid",
  ADMIN: "midnight",
};

export const VEHICLE_STATUS_VARIANTS: Record<VehicleStatus, BadgeVariant> = {
  AVAILABLE: "accent",
  RESERVED: "warning",
  SOLD: "brand",
  OFF_SHELF: "neutral",
};

export const RESERVATION_STATUS_VARIANTS: Record<ReservationStatus, BadgeVariant> = {
  PENDING: "warning",
  ACCEPTED: "accent",
  REJECTED: "danger",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
  COMPLETED: "brand",
};

export const MODERATION_STATUS_VARIANTS: Record<ModerationStatus, BadgeVariant> = {
  APPROVED: "neutral",
  PENDING_REVIEW: "warning",
  REJECTED: "danger",
};

type SemanticBadgeProps = Omit<BadgeProps, "variant" | "children">;

export function RoleBadge({ role, ...props }: SemanticBadgeProps & { role: ActiveRole }) {
  return (
    <Badge variant={ROLE_VARIANTS[role]} dot {...props}>
      {ROLE_LABELS[role]}
    </Badge>
  );
}

/** `AVAILABLE` renders a live ping so in-stock listings read as "on air". */
export function VehicleStatusBadge({
  status,
  ...props
}: SemanticBadgeProps & { status: VehicleStatus }) {
  return (
    <Badge variant={VEHICLE_STATUS_VARIANTS[status]} dot pulse={status === "AVAILABLE"} {...props}>
      {VEHICLE_STATUS_LABELS[status]}
    </Badge>
  );
}

/** `ACCEPTED` pulses: contact details are unlocked and the hand-over is live. */
export function ReservationStatusBadge({
  status,
  ...props
}: SemanticBadgeProps & { status: ReservationStatus }) {
  return (
    <Badge
      variant={RESERVATION_STATUS_VARIANTS[status]}
      dot
      pulse={status === "ACCEPTED"}
      {...props}
    >
      {RESERVATION_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ModerationStatusBadge({
  status,
  ...props
}: SemanticBadgeProps & { status: ModerationStatus }) {
  return (
    <Badge variant={MODERATION_STATUS_VARIANTS[status]} {...props}>
      {MODERATION_STATUS_LABELS[status]}
    </Badge>
  );
}
