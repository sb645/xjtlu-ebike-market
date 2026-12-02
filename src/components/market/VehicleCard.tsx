import {
  BadgeCheck,
  BatteryCharging,
  Bike,
  Eye,
  Gauge,
  Heart,
  Images,
  MapPin,
  Minus,
  ScrollText,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { TiltSpotlightCard } from "@/components/motion/MotionPrimitives";
import { Badge, focusRingClass, VehicleStatusBadge, type BadgeVariant } from "@/components/ui";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_ZONE_FULL_LABELS,
  LICENSE_TYPE_LABELS,
} from "@/lib/constants/xjtlu";
import { cn, formatPrice } from "@/lib/utils";
import type {
  PriceCompetitiveness,
  PriceReferenceDto,
  PriceTier,
  VehicleCardDto,
} from "@/types/market";

/* -------------------------------------------------------------------------- */
/*                        Price competitiveness badge                         */
/* -------------------------------------------------------------------------- */

/**
 * Signed % difference of the asking price vs. the peer median. Derived from the
 * raw prices so the display never depends on how `diffPercent` is scaled.
 */
export function priceDiffPercent(askingPrice: number, reference: PriceReferenceDto): number | null {
  if (reference.medianPrice !== null && reference.medianPrice > 0) {
    return ((askingPrice - reference.medianPrice) / reference.medianPrice) * 100;
  }
  return reference.diffPercent;
}

/** Which peer group the reference price was drawn from (widest fallback last). */
export const PRICE_TIER_LABELS: Record<PriceTier, string> = {
  BRAND_AGE: "同品牌 · 相近车龄",
  BRAND_ONLY: "同品牌（放宽车龄）",
  AGE_BAND: "全品牌 · 相近车龄",
  INSUFFICIENT: "样本不足",
};

const COMPETITIVENESS_VARIANT: Record<PriceCompetitiveness, BadgeVariant> = {
  GREAT_DEAL: "accent",
  FAIR: "brand",
  ABOVE_MARKET: "warning",
  INSUFFICIENT: "outline",
};

const COMPETITIVENESS_ICON: Record<PriceCompetitiveness, LucideIcon | null> = {
  GREAT_DEAL: TrendingDown,
  FAIR: Minus,
  ABOVE_MARKET: TrendingUp,
  INSUFFICIENT: null,
};

export function priceCompetitivenessText(
  label: PriceCompetitiveness,
  diff: number | null,
): string {
  const magnitude = diff === null ? null : Math.abs(diff).toFixed(0);
  switch (label) {
    case "GREAT_DEAL":
      return magnitude ? `低于参考价 ${magnitude}%` : "低于参考价";
    case "ABOVE_MARKET":
      return magnitude ? `高于参考价 ${magnitude}%` : "高于参考价";
    case "FAIR":
      return "价格合理";
    default:
      return "参考样本不足";
  }
}

export function PriceCompetitivenessBadge({
  askingPrice,
  reference,
  className,
}: {
  askingPrice: number;
  reference: PriceReferenceDto;
  className?: string;
}) {
  const diff = priceDiffPercent(askingPrice, reference);
  const Icon = COMPETITIVENESS_ICON[reference.label];
  return (
    <Badge
      variant={COMPETITIVENESS_VARIANT[reference.label]}
      className={cn("tabular-nums", reference.label === "INSUFFICIENT" && "text-muted", className)}
      title={
        reference.medianPrice !== null
          ? `同类参考中位价 ${formatPrice(reference.medianPrice)}（n=${reference.sampleSize}）`
          : `同类参考样本 n=${reference.sampleSize}，不足以给出判断`
      }
    >
      {Icon ? <Icon aria-hidden="true" /> : null}
      {priceCompetitivenessText(reference.label, diff)}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Vehicle card                                */
/* -------------------------------------------------------------------------- */

export function VehiclePhotoPlaceholder({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(206,87,193,0.14),transparent_55%),linear-gradient(160deg,#f1effa,#e8e6f5)] text-iris/45",
        className,
      )}
    >
      <Bike strokeWidth={1.25} className="size-12" />
    </div>
  );
}

export interface VehicleCardProps {
  vehicle: VehicleCardDto;
  /** Set on the first row of cards so the LCP image is not lazy-loaded. */
  priority?: boolean;
}

/**
 * Market-hall card: 4:3 cover → title → price row → ≤3 spec chips → pickup &
 * seller meta. The whole card is a single link target for easy tapping; the 3D
 * tilt, spotlight aura, lift, floating badges and photo zoom are mouse-hover
 * enhancements only.
 *
 * Depth contract: `TiltSpotlightCard` → Link → photo / body / price wrappers all
 * keep `[transform-style:preserve-3d]` and avoid `overflow-hidden`, so the
 * status badge, photo-count pill and price row can float on `translateZ` while
 * hovered. They sit flat at rest so text rasterises crisply.
 */
const FLOAT_HIGH =
  "[backface-visibility:hidden] transition-transform duration-300 ease-out group-hover/spotlight:[transform:translateZ(20px)] motion-reduce:transition-none motion-reduce:group-hover/spotlight:[transform:none]";
const FLOAT_LOW =
  "[backface-visibility:hidden] transition-transform duration-300 ease-out group-hover/spotlight:[transform:translateZ(14px)] motion-reduce:transition-none motion-reduce:group-hover/spotlight:[transform:none]";
const PRESERVE_3D = "[transform-style:preserve-3d]";

export function VehicleCard({ vehicle, priority = false }: VehicleCardProps) {
  const retention =
    vehicle.originalPrice > 0 ? (vehicle.askingPrice / vehicle.originalPrice) * 100 : null;
  const sellerInitial = vehicle.sellerName.trim().charAt(0) || "西";

  return (
    <TiltSpotlightCard className="flex w-full">
      <Link
        href={`/vehicles/${vehicle.id}`}
        className={cn(
          "group/card relative flex w-full flex-col rounded-2xl border border-border/80 bg-surface text-ink",
          "shadow-[0_1px_2px_rgba(1,5,68,0.04),0_10px_28px_-18px_rgba(1,5,68,0.18)] transition-shadow duration-300 ease-out",
          "hover:shadow-[0_1px_2px_rgba(1,5,68,0.05),0_26px_48px_-24px_rgba(109,40,217,0.5)]",
          PRESERVE_3D,
          focusRingClass,
        )}
      >
        <div className={cn("relative aspect-[4/3] w-full", PRESERVE_3D)}>
          <div className="absolute inset-0 overflow-hidden rounded-t-[calc(1rem-1px)] bg-canvas">
            {vehicle.coverImage ? (
              <img
                src={vehicle.coverImage}
                alt={`${vehicle.brand} ${vehicle.model} 实拍封面`}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                className="size-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
              />
            ) : (
              <VehiclePhotoPlaceholder className="size-full" />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#010544]/45 via-transparent to-[#010544]/15 opacity-80 transition-opacity duration-300 group-hover/card:opacity-100"
            />
          </div>
          <div className={cn("absolute top-3 left-3", FLOAT_HIGH)}>
            <VehicleStatusBadge
              status={vehicle.status}
              className="border-white/70 bg-white/90 shadow-[0_2px_8px_rgba(1,5,68,0.18)] backdrop-blur-md"
            />
          </div>
          {vehicle.imageCount > 1 ? (
            <span
              className={cn(
                "absolute top-3 right-3 inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#010544]/55 px-2 py-0.5 text-[11px] font-medium text-white tabular-nums shadow-[0_2px_8px_rgba(1,5,68,0.25)] backdrop-blur-md",
                FLOAT_HIGH,
              )}
            >
              <Images aria-hidden="true" className="size-3" />
              {vehicle.imageCount} 张
            </span>
          ) : null}
        </div>

        <div className={cn("flex flex-1 flex-col gap-3.5 px-4 pt-4 pb-4", PRESERVE_3D)}>
          <div className="space-y-1">
            <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold tracking-[-0.01em] text-ink transition-colors duration-200 group-hover/card:text-brand">
              {vehicle.title}
            </h3>
            <p className="text-xs text-muted">
              {vehicle.brand} {vehicle.model} · 车龄{" "}
              <span className="tabular-nums">{vehicle.ageMonths}</span> 个月
            </p>
          </div>

          <div className={cn("space-y-2", PRESERVE_3D)}>
            <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", FLOAT_LOW)}>
              <span className="text-[22px] leading-none font-semibold tracking-[-0.02em] text-brand tabular-nums">
                {formatPrice(vehicle.askingPrice)}
              </span>
              {vehicle.originalPrice > vehicle.askingPrice ? (
                <span className="text-xs text-muted line-through tabular-nums">
                  {formatPrice(vehicle.originalPrice)}
                </span>
              ) : null}
              {retention !== null ? (
                <span className="ml-auto text-[11px] font-medium text-muted tabular-nums">
                  保值 {retention.toFixed(0)}%
                </span>
              ) : null}
            </div>
            <PriceCompetitivenessBadge
              askingPrice={vehicle.askingPrice}
              reference={vehicle.priceReference}
            />
          </div>

          <ul aria-label="关键参数" className="flex flex-wrap gap-1.5">
            <li>
              <Badge variant="neutral" className="tabular-nums">
                <BatteryCharging aria-hidden="true" />
                {BATTERY_TYPE_LABELS[vehicle.batteryType]} · {vehicle.batteryHealth}%
              </Badge>
            </li>
            <li>
              <Badge variant="neutral" className="tabular-nums">
                <Gauge aria-hidden="true" />
                续航 {vehicle.rangeKm} km
              </Badge>
            </li>
            <li>
              <Badge variant={vehicle.licenseType === "GREEN_PLATE" ? "accent" : "neutral"}>
                <ScrollText aria-hidden="true" />
                {LICENSE_TYPE_LABELS[vehicle.licenseType]}
              </Badge>
            </li>
          </ul>

          <div className="mt-auto space-y-2 border-t border-dashed border-border pt-3 text-xs text-muted">
            <p className="flex items-start gap-1.5">
              <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-iris/70" />
              <span className="line-clamp-1">
                {CAMPUS_ZONE_FULL_LABELS[vehicle.campusZone]} · {vehicle.pickupLandmark}
              </span>
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-iris text-[10px] font-semibold text-white"
                >
                  {sellerInitial}
                </span>
                <span className="truncate text-ink">{vehicle.sellerName}</span>
                {vehicle.sellerVerified ? (
                  <BadgeCheck aria-label="西浦邮箱认证" className="size-3.5 shrink-0 text-accent" />
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                <span className="inline-flex items-center gap-1" title="浏览">
                  <Eye aria-hidden="true" className="size-3.5" />
                  <span className="sr-only">浏览</span>
                  {vehicle.viewCount}
                </span>
                <span className="inline-flex items-center gap-1" title="收藏">
                  <Heart
                    aria-hidden="true"
                    className={cn("size-3.5", vehicle.isFavorited && "fill-orchid text-orchid")}
                  />
                  <span className="sr-only">{vehicle.isFavorited ? "已收藏，收藏数" : "收藏"}</span>
                  {vehicle.favoriteCount}
                </span>
              </span>
            </div>
          </div>
        </div>
      </Link>
    </TiltSpotlightCard>
  );
}
