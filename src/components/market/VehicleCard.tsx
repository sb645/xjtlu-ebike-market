import {
  BatteryCharging,
  Bike,
  Eye,
  Gauge,
  Heart,
  Images,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Badge, focusRingClass, VehicleStatusBadge, type BadgeVariant } from "@/components/ui";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_ZONE_LABELS,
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
  FAIR: "neutral",
  ABOVE_MARKET: "warning",
  INSUFFICIENT: "outline",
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
      className={cn("flex items-center justify-center bg-canvas text-muted/60", className)}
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
 * seller meta. The whole card is a single link target for easy tapping.
 */
export function VehicleCard({ vehicle, priority = false }: VehicleCardProps) {
  const retention =
    vehicle.originalPrice > 0 ? (vehicle.askingPrice / vehicle.originalPrice) * 100 : null;

  return (
    <Link
      href={`/vehicles/${vehicle.id}`}
      className={cn(
        "group flex w-full flex-col overflow-hidden rounded-xl border border-border bg-surface text-ink",
        "shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-brand/30",
        focusRingClass,
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-canvas">
        {vehicle.coverImage ? (
          <img
            src={vehicle.coverImage}
            alt={`${vehicle.brand} ${vehicle.model} 实拍封面`}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <VehiclePhotoPlaceholder className="size-full" />
        )}
        <div className="absolute top-2.5 left-2.5">
          <VehicleStatusBadge status={vehicle.status} className="bg-surface/95" />
        </div>
        {vehicle.imageCount > 1 ? (
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-ink/70 px-1.5 py-0.5 text-[11px] font-medium text-white tabular-nums">
            <Images aria-hidden="true" className="size-3" />
            {vehicle.imageCount} 张
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pt-3.5 pb-4">
        <div className="space-y-1">
          <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-ink group-hover:text-brand">
            {vehicle.title}
          </h3>
          <p className="text-xs text-muted">
            {vehicle.brand} {vehicle.model} · 车龄{" "}
            <span className="tabular-nums">{vehicle.ageMonths}</span> 个月
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xl font-semibold text-ink tabular-nums">
              {formatPrice(vehicle.askingPrice)}
            </span>
            {vehicle.originalPrice > vehicle.askingPrice ? (
              <span className="text-xs text-muted line-through tabular-nums">
                {formatPrice(vehicle.originalPrice)}
              </span>
            ) : null}
            {retention !== null ? (
              <span className="text-xs text-muted tabular-nums">保值 {retention.toFixed(0)}%</span>
            ) : null}
          </div>
          <PriceCompetitivenessBadge askingPrice={vehicle.askingPrice} reference={vehicle.priceReference} />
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
              {LICENSE_TYPE_LABELS[vehicle.licenseType]}
            </Badge>
          </li>
        </ul>

        <div className="mt-auto space-y-1.5 border-t border-border pt-3 text-xs text-muted">
          <p className="flex items-start gap-1.5">
            <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span className="line-clamp-1">
              {CAMPUS_ZONE_LABELS[vehicle.campusZone]} · {vehicle.pickupLandmark}
            </span>
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate text-ink">{vehicle.sellerName}</span>
              {vehicle.sellerVerified ? (
                <ShieldCheck
                  aria-label="西浦邮箱认证"
                  className="size-3.5 shrink-0 text-accent"
                />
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
                  className={cn("size-3.5", vehicle.isFavorited && "fill-accent text-accent")}
                />
                <span className="sr-only">{vehicle.isFavorited ? "已收藏，收藏数" : "收藏"}</span>
                {vehicle.favoriteCount}
              </span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
