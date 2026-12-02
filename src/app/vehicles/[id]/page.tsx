import type { Metadata } from "next";
import {
  ArrowLeft,
  BatteryCharging,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Gauge,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  TrendingDown,
  UnlockKeyhole,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { PricePositionChart } from "@/components/market/PricePositionChart";
import {
  PRICE_TIER_LABELS,
  PriceCompetitivenessBadge,
  priceDiffPercent,
} from "@/components/market/VehicleCard";
import {
  VehicleDetailActions,
  VehicleFavoriteControl,
} from "@/components/market/VehicleDetailActions";
import { VehicleGallery } from "@/components/market/VehicleGallery";
import { ViewTracker } from "@/components/market/ViewTracker";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  focusRingClass,
  ModerationStatusBadge,
  VehicleStatusBadge,
} from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_ZONE_FULL_LABELS,
  HANDOVER_CHECKLIST_ITEMS,
  LICENSE_TYPE_LABELS,
} from "@/lib/constants/xjtlu";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import { getVehicleDetail } from "@/server/services/market.service";
import type { VehicleDetailDto } from "@/types/market";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "车辆详情 · XJTLU 二手电动车平台",
};

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionContext();
  const detail = await getVehicleDetail(id, session);
  if (!detail) {
    notFound();
  }

  const discount =
    detail.originalPrice > 0
      ? ((detail.originalPrice - detail.askingPrice) / detail.originalPrice) * 100
      : null;
  const diff = priceDiffPercent(detail.askingPrice, detail.priceReference);

  return (
    <div className={cn(PAGE_CONTAINER, "py-6 sm:py-8")}>
      <ViewTracker vehicleId={detail.id} />

      {/* Breadcrumb */}
      <nav aria-label="面包屑" className="mb-6 flex min-w-0 items-center gap-2 text-sm text-muted">
        <Link
          href="/"
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/80 bg-white/80 px-3 py-1 font-medium text-ink shadow-[0_1px_2px_rgba(1,5,68,0.05)] transition-colors hover:border-iris/30 hover:text-brand",
            focusRingClass,
          )}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          市场大厅
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate text-ink">
          {detail.brand} {detail.model}
        </span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        {/* Gallery */}
        <div className="relative z-20 min-w-0 lg:col-start-1 lg:row-start-1">
          <VehicleGallery images={detail.images} title={detail.title} />
        </div>

        {/* Sticky summary + seller — scrolls independently of the main column on lg+ */}
        <aside className="relative z-10 flex flex-col gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:-mx-3 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:overscroll-y-contain lg:px-3 lg:py-1 lg:*:shrink-0 scroll-rail">
          <Card className="relative overflow-hidden">
            <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
            <CardHeader className="gap-3 pt-5 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <VehicleStatusBadge status={detail.status} />
                {detail.moderationStatus !== "APPROVED" ? (
                  <ModerationStatusBadge status={detail.moderationStatus} />
                ) : null}
                {detail.licenseType === "GREEN_PLATE" ? (
                  <Badge variant="accent">{LICENSE_TYPE_LABELS.GREEN_PLATE}</Badge>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <h1 className="text-2xl leading-snug font-semibold tracking-[-0.02em] text-ink">
                  {detail.title}
                </h1>
                <p className="text-sm text-muted">
                  {detail.brand} {detail.model} · 发布于{" "}
                  <span className="tabular-nums">{formatDateTimeShanghai(detail.createdAt)}</span>
                </p>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-2.5 rounded-2xl border border-iris/10 bg-gradient-to-br from-iris/[0.05] via-white to-orchid/[0.06] p-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-[34px] leading-none font-semibold tracking-[-0.03em] text-brand tabular-nums">
                    {formatPrice(detail.askingPrice)}
                  </span>
                  <span className="text-sm text-muted line-through tabular-nums">
                    原价 {formatPrice(detail.originalPrice)}
                  </span>
                  {discount !== null && discount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-strong tabular-nums">
                      <TrendingDown aria-hidden="true" className="size-3" />
                      较原价降 {discount.toFixed(1)}%
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <PriceCompetitivenessBadge
                    askingPrice={detail.askingPrice}
                    reference={detail.priceReference}
                  />
                  {detail.priceReference.medianPrice !== null ? (
                    <span className="tabular-nums">
                      参考中位价 {formatPrice(detail.priceReference.medianPrice)}
                      {diff !== null ? `（${diff > 0 ? "+" : ""}${diff.toFixed(1)}%）` : null} ·{" "}
                      {PRICE_TIER_LABELS[detail.priceReference.tier]} · n=
                      {detail.priceReference.sampleSize}
                    </span>
                  ) : (
                    <span className="tabular-nums">
                      同类样本 n={detail.priceReference.sampleSize}，暂不足以判断
                    </span>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2">
                <KeyStat icon={CalendarDays} label="车龄" value={`${detail.ageMonths} 个月`} />
                <KeyStat
                  icon={BatteryCharging}
                  label="电池健康"
                  value={`${detail.batteryHealth}%`}
                  hint={BATTERY_TYPE_LABELS[detail.batteryType]}
                />
                <KeyStat icon={Gauge} label="实测续航" value={`${detail.rangeKm} km`} />
                <KeyStat
                  icon={MapPin}
                  label="所在区域"
                  value={CAMPUS_ZONE_FULL_LABELS[detail.campusZone]}
                  numeric={false}
                />
              </dl>

              <VehicleDetailActions detail={detail} />
            </CardContent>

            <CardFooter className="flex-wrap justify-between text-xs text-muted tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Eye aria-hidden="true" className="size-3.5" />
                {detail.viewCount} 次浏览
              </span>
              <VehicleFavoriteControl detail={detail} />
            </CardFooter>
          </Card>

          <SellerCard detail={detail} />
        </aside>

        {/* Main column below gallery */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
          <MotionSection as="div">
            <Card>
              <CardHeader>
                <CardTitle>车况与配置</CardTitle>
                <CardDescription>卖家填写的结构化车况，线下验车时请逐项核对。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                  <SpecItem label="品牌型号" value={`${detail.brand} ${detail.model}`} />
                  <SpecItem label="购入年份" value={`${detail.purchaseYear} 年`} numeric />
                  <SpecItem label="车龄" value={`${detail.ageMonths} 个月`} numeric />
                  <SpecItem label="电池类型" value={BATTERY_TYPE_LABELS[detail.batteryType]} />
                  <SpecItem label="电池健康度" value={`${detail.batteryHealth}%`} numeric />
                  <SpecItem label="实测续航" value={`${detail.rangeKm} km`} numeric />
                  <SpecItem label="牌照类型" value={LICENSE_TYPE_LABELS[detail.licenseType]} />
                  <SpecItem label="所在区域" value={CAMPUS_ZONE_FULL_LABELS[detail.campusZone]} />
                  <SpecItem label="交割地标" value={detail.pickupLandmark} />
                </dl>

                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-muted">随车配件</h3>
                  {detail.accessories.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {detail.accessories.map((item) => (
                        <li key={item}>
                          <Badge variant="outline">{item}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">卖家未登记随车配件</p>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-muted">详细车况说明</h3>
                  <p className="rounded-xl border border-border/70 bg-canvas/60 px-4 py-3 text-sm leading-relaxed whitespace-pre-line text-ink">
                    {detail.description || "卖家暂未填写详细说明。"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </MotionSection>

          <MotionSection as="div">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <ChartNoAxesColumn aria-hidden="true" className="size-4 text-iris" />
                      <CardTitle>同类车价格位置</CardTitle>
                    </div>
                    <CardDescription>
                      对比近期同类电动车的最低价、参考价与最高价，一眼看懂这辆车值不值。
                    </CardDescription>
                  </div>
                  <Badge variant="neutral" className="tabular-nums">
                    {PRICE_TIER_LABELS[detail.priceReference.tier]} · n=
                    {detail.priceReference.sampleSize}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <PricePositionChart
                  reference={detail.priceReference}
                  askingPrice={detail.askingPrice}
                />
              </CardContent>
            </Card>
          </MotionSection>

          <MotionSection as="div">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ClipboardCheck aria-hidden="true" className="size-4 text-iris" />
                  <CardTitle>西浦线下验车与交割清单</CardTitle>
                </div>
                <CardDescription>
                  建议在白天、于校内公开地标完成交割，以下 5 项逐一确认后再付款。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ol className="relative space-y-1">
                  {HANDOVER_CHECKLIST_ITEMS.map((item, index) => (
                    <li key={item.id} className="relative flex gap-4 rounded-xl px-2 py-3 transition-colors hover:bg-canvas/70">
                      {index < HANDOVER_CHECKLIST_ITEMS.length - 1 ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-11 bottom-[-8px] left-[23px] w-px bg-gradient-to-b from-iris/30 to-transparent"
                        />
                      ) : null}
                      <span className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-iris text-xs font-semibold text-white shadow-[0_6px_14px_-6px_rgba(109,40,217,0.7)] tabular-nums">
                        {index + 1}
                      </span>
                      <div className="space-y-0.5 pt-1">
                        <p className="text-sm font-medium text-ink">{item.title}</p>
                        <p className="text-sm leading-relaxed text-muted">{item.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </MotionSection>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Sub-sections                                */
/* -------------------------------------------------------------------------- */

function KeyStat({
  icon: Icon,
  label,
  value,
  hint,
  numeric = true,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
  hint?: string;
  numeric?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-white px-3 py-2.5">
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-iris/[0.07] text-iris"
      >
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className={cn("text-sm font-semibold text-ink", numeric && "tabular-nums")}>
          {value}
          {hint ? <span className="ml-1 text-xs font-normal text-muted">{hint}</span> : null}
        </dd>
      </div>
    </div>
  );
}

function SpecItem({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return (
    <div className="min-w-0 space-y-0.5 rounded-xl bg-canvas/70 px-3 py-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("font-medium break-words text-ink", numeric && "tabular-nums")}>{value}</dd>
    </div>
  );
}

function SellerCard({ detail }: { detail: VehicleDetailDto }) {
  const { seller, viewer } = detail;
  const contact = viewer.unlockedContact;
  const initial = seller.name.trim().charAt(0) || "西";

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#010544,#6d28d9,#ce57c1,#0d9488,#010544)] p-[2px]"
          >
            <span className="inline-flex size-full items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
              {initial}
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <CardTitle className="truncate">{seller.name}</CardTitle>
              {seller.studentVerified ? (
                <Badge variant="accent">
                  <ShieldCheck aria-hidden="true" />
                  西浦认证
                </Badge>
              ) : (
                <Badge variant="neutral">未认证</Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted">常用区域 · {CAMPUS_ZONE_FULL_LABELS[seller.campusZone]}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-canvas/70 px-3 py-2.5 text-center">
            <dt className="text-xs text-muted">在售车辆</dt>
            <dd className="text-xl font-semibold tracking-tight text-brand tabular-nums">{seller.listedCount}</dd>
          </div>
          <div className="rounded-xl bg-canvas/70 px-3 py-2.5 text-center">
            <dt className="text-xs text-muted">已成交</dt>
            <dd className="text-xl font-semibold tracking-tight text-brand tabular-nums">{seller.soldCount}</dd>
          </div>
        </dl>

        {contact ? (
          <div className="space-y-2 rounded-xl border border-accent/25 bg-gradient-to-br from-accent/[0.08] to-[#2dd4bf]/[0.06] p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-accent-strong">
              <UnlockKeyhole aria-hidden="true" className="size-3.5" />
              {viewer.isOwner ? "你的联系方式（买家在预约被接受后可见）" : "联系方式已解锁"}
            </p>
            <dl className="space-y-1.5 text-sm">
              <div className="flex items-center gap-2">
                <dt className="flex items-center gap-1 text-muted">
                  <MessageCircle aria-hidden="true" className="size-3.5" />
                  微信
                </dt>
                <dd className="ml-auto font-medium text-ink select-all">{contact.wechat ?? "未填写"}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="flex items-center gap-1 text-muted">
                  <Phone aria-hidden="true" className="size-3.5" />
                  手机
                </dt>
                <dd className="ml-auto font-medium text-ink tabular-nums select-all">
                  {contact.phone ?? "未填写"}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="flex gap-2.5 rounded-xl border border-dashed border-iris/25 bg-iris/[0.03] px-3 py-2.5">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-iris" />
            <p className="text-xs leading-relaxed text-muted">
              发起预约并由卖家确认后解锁真实姓名与校内联系方式（微信 / 手机号），平台默认脱敏保护个人隐私。
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
