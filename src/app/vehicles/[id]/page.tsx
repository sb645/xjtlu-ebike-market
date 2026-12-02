import type { Metadata } from "next";
import {
  ArrowLeft,
  BatteryCharging,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Gauge,
  Heart,
  Info,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PricePositionChart } from "@/components/market/PricePositionChart";
import {
  PRICE_TIER_LABELS,
  PriceCompetitivenessBadge,
  priceDiffPercent,
} from "@/components/market/VehicleCard";
import { VehicleGallery } from "@/components/market/VehicleGallery";
import { ViewTracker } from "@/components/market/ViewTracker";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ModerationStatusBadge,
  ReservationStatusBadge,
  VehicleStatusBadge,
} from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_ZONE_LABELS,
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <ViewTracker vehicleId={detail.id} />

      {/* Breadcrumb */}
      <nav aria-label="面包屑" className="mb-5 flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="inline-flex items-center gap-1 rounded hover:text-brand">
          <ArrowLeft aria-hidden="true" className="size-4" />
          市场大厅
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate text-ink">
          {detail.brand} {detail.model}
        </span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        {/* Gallery */}
        <div className="lg:col-start-1 lg:row-start-1">
          <VehicleGallery images={detail.images} title={detail.title} />
        </div>

        {/* Sticky summary + seller */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <Card>
            <CardHeader className="gap-3 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <VehicleStatusBadge status={detail.status} />
                {detail.moderationStatus !== "APPROVED" ? (
                  <ModerationStatusBadge status={detail.moderationStatus} />
                ) : null}
                {detail.licenseType === "GREEN_PLATE" ? (
                  <Badge variant="accent">{LICENSE_TYPE_LABELS.GREEN_PLATE}</Badge>
                ) : null}
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl leading-snug font-semibold text-ink">{detail.title}</h1>
                <p className="text-sm text-muted">
                  {detail.brand} {detail.model} · 发布于{" "}
                  <span className="tabular-nums">{formatDateTimeShanghai(detail.createdAt)}</span>
                </p>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums">
                    {formatPrice(detail.askingPrice)}
                  </span>
                  <span className="text-sm text-muted line-through tabular-nums">
                    原价 {formatPrice(detail.originalPrice)}
                  </span>
                  {discount !== null && discount > 0 ? (
                    <span className="text-sm font-medium text-accent tabular-nums">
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

              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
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
                  label="交割校区"
                  value={CAMPUS_ZONE_LABELS[detail.campusZone]}
                  numeric={false}
                />
              </dl>

              <ActionPanel detail={detail} />
            </CardContent>

            <CardFooter className="justify-between text-xs text-muted tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Eye aria-hidden="true" className="size-3.5" />
                {detail.viewCount} 次浏览
              </span>
              <span className="inline-flex items-center gap-1">
                <Heart
                  aria-hidden="true"
                  className={cn("size-3.5", detail.viewer.isFavorited && "fill-accent text-accent")}
                />
                {detail.favoriteCount} 人收藏
                {detail.viewer.isFavorited ? "（含你）" : null}
              </span>
            </CardFooter>
          </Card>

          <SellerCard detail={detail} />
        </aside>

        {/* Main column below gallery */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
          <Card>
            <CardHeader>
              <CardTitle>车况与配置</CardTitle>
              <CardDescription>卖家填写的结构化车况，线下验车时请逐项核对。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <SpecItem label="品牌型号" value={`${detail.brand} ${detail.model}`} />
                <SpecItem label="购入年份" value={`${detail.purchaseYear} 年`} numeric />
                <SpecItem label="车龄" value={`${detail.ageMonths} 个月`} numeric />
                <SpecItem label="电池类型" value={BATTERY_TYPE_LABELS[detail.batteryType]} />
                <SpecItem label="电池健康度" value={`${detail.batteryHealth}%`} numeric />
                <SpecItem label="实测续航" value={`${detail.rangeKm} km`} numeric />
                <SpecItem label="牌照类型" value={LICENSE_TYPE_LABELS[detail.licenseType]} />
                <SpecItem label="交割校区" value={CAMPUS_ZONE_LABELS[detail.campusZone]} />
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
                <p className="text-sm leading-relaxed whitespace-pre-line text-ink">
                  {detail.description || "卖家暂未填写详细说明。"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle>同类车价格位置</CardTitle>
                  <CardDescription>
                    以近期同类车辆的挂牌 / 成交价为参照，展示最低 ~ Q1 ~ 中位 ~ Q3 ~ 最高区间。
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

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ClipboardCheck aria-hidden="true" className="size-4 text-brand" />
                <CardTitle>西浦线下验车与交割清单</CardTitle>
              </div>
              <CardDescription>
                建议在白天、于校内公开地标完成交割，以下 5 项逐一确认后再付款。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="divide-y divide-border rounded-lg border border-border">
                {HANDOVER_CHECKLIST_ITEMS.map((item, index) => (
                  <li key={item.id} className="flex gap-3 px-4 py-3">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-brand/8 text-xs font-semibold text-brand tabular-nums">
                      {index + 1}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-ink">{item.title}</p>
                      <p className="text-sm leading-relaxed text-muted">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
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
    <div className="flex flex-col gap-0.5 bg-surface px-3 py-2.5">
      <dt className="flex items-center gap-1 text-xs text-muted">
        <Icon aria-hidden="true" className="size-3.5" />
        {label}
      </dt>
      <dd className={cn("text-sm font-semibold text-ink", numeric && "tabular-nums")}>
        {value}
        {hint ? <span className="ml-1 text-xs font-normal text-muted">{hint}</span> : null}
      </dd>
    </div>
  );
}

function SpecItem({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("font-medium break-words text-ink", numeric && "tabular-nums")}>{value}</dd>
    </div>
  );
}

function Notice({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "brand" | "warning" | "neutral";
  icon: typeof Info;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-lg border px-3 py-2.5",
        tone === "brand" && "border-brand/15 bg-brand/8",
        tone === "warning" && "border-warning/25 bg-warning/8",
        tone === "neutral" && "border-border bg-canvas",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "brand" && "text-brand",
          tone === "warning" && "text-warning",
          tone === "neutral" && "text-muted",
        )}
      />
      <div className="min-w-0 space-y-1">
        <p
          className={cn(
            "text-sm font-medium",
            tone === "brand" && "text-brand",
            tone === "warning" && "text-warning",
            tone === "neutral" && "text-ink",
          )}
        >
          {title}
        </p>
        {children ? <div className="text-xs leading-relaxed text-muted">{children}</div> : null}
      </div>
    </div>
  );
}

/** Role-aware transaction entry. Writes land in Phase 3; this renders the boundary. */
function ActionPanel({ detail }: { detail: VehicleDetailDto }) {
  const { viewer } = detail;
  const loginHref = `/login?next=${encodeURIComponent(`/vehicles/${detail.id}`)}`;

  if (viewer.isOwner) {
    return (
      <div className="space-y-3">
        <Notice tone="brand" icon={Store} title="这是您发布的车辆">
          买家无法看到你的联系方式，直到你在卖家工作台接受其预约。
          {detail.moderationStatus === "PENDING_REVIEW" && detail.anomalyReason ? (
            <span className="mt-1 block text-warning">定价待核查：{detail.anomalyReason}</span>
          ) : null}
        </Notice>
        <Link href="/seller" className={cn(buttonVariants({ variant: "primary" }), "w-full")}>
          前往卖家工作台管理
        </Link>
      </div>
    );
  }

  if (viewer.canSwitchToBuyer || viewer.activeRole === "SELLER") {
    return (
      <Notice tone="warning" icon={TriangleAlert} title="当前为卖家视角，暂不能预约">
        请先在顶部导航点击「切换为买家视角」，再发起预约看车。买卖身份严格分离，避免误操作。
      </Notice>
    );
  }

  if (viewer.activeRole === "ADMIN") {
    return (
      <Notice tone="neutral" icon={ShieldCheck} title="管理员视角仅供查看">
        管理员不参与交易；如需核查定价请前往
        <Link href="/admin/dashboard" className="mx-0.5 font-medium text-brand hover:underline">
          数据大盘
        </Link>
        。
      </Notice>
    );
  }

  if (!viewer.authenticated) {
    return (
      <div className="space-y-2">
        <Link href={loginHref} className={cn(buttonVariants({ variant: "primary" }), "w-full")}>
          登录后预约看车
        </Link>
        <p className="text-center text-xs text-muted">
          仅限西浦邮箱认证师生，预约被卖家确认后解锁联系方式
        </p>
      </div>
    );
  }

  // BUYER perspective
  if (viewer.reservation) {
    const r = viewer.reservation;
    return (
      <div className="space-y-3 rounded-lg border border-border bg-canvas/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink">我的预约</span>
          <ReservationStatusBadge status={r.status} />
        </div>
        <dl className="grid gap-2 text-sm">
          <div className="flex items-start gap-2">
            <dt className="flex shrink-0 items-center gap-1 text-muted">
              <CalendarClock aria-hidden="true" className="size-3.5" />
              看车时间
            </dt>
            <dd className="ml-auto text-right text-ink tabular-nums">
              {formatDateTimeShanghai(r.scheduledAt)}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="flex shrink-0 items-center gap-1 text-muted">
              <MapPin aria-hidden="true" className="size-3.5" />
              约定地标
            </dt>
            <dd className="ml-auto text-right text-ink">{r.pickupLandmark}</dd>
          </div>
          {r.agreedPrice !== null ? (
            <div className="flex items-start gap-2">
              <dt className="text-muted">约定价格</dt>
              <dd className="ml-auto font-semibold text-ink tabular-nums">
                {formatPrice(r.agreedPrice)}
              </dd>
            </div>
          ) : null}
          {r.status === "PENDING" ? (
            <div className="flex items-start gap-2">
              <dt className="text-muted">确认截止</dt>
              <dd className="ml-auto text-right text-warning tabular-nums">
                {formatDateTimeShanghai(r.expiresAt)}
              </dd>
            </div>
          ) : null}
        </dl>
        <Link href="/reservations" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}>
          查看我的预约
        </Link>
      </div>
    );
  }

  if (detail.status !== "AVAILABLE") {
    return (
      <Notice tone="neutral" icon={Info} title="该车辆当前不可预约">
        车辆{detail.status === "RESERVED" ? "已被其他同学预订" : "已成交或下架"}，可返回市场大厅查看相似车辆。
      </Notice>
    );
  }

  return (
    <div className="space-y-2">
      <Button className="w-full" disabled aria-describedby="reserve-hint">
        <CalendarClock aria-hidden="true" />
        发起预约看车
      </Button>
      <p id="reserve-hint" className="text-center text-xs text-muted">
        在线预约将于下一版本开放 · 卖家确认后解锁校内联系方式
      </p>
    </div>
  );
}

function SellerCard({ detail }: { detail: VehicleDetailDto }) {
  const { seller, viewer } = detail;
  const contact = viewer.unlockedContact;

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-canvas text-muted ring-1 ring-border">
            <UserRound aria-hidden="true" className="size-5" />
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
            <p className="mt-0.5 text-xs text-muted">常用校区 · {CAMPUS_ZONE_LABELS[seller.campusZone]}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border">
          <div className="px-3 py-2 text-center">
            <dt className="text-xs text-muted">在售车辆</dt>
            <dd className="text-lg font-semibold text-ink tabular-nums">{seller.listedCount}</dd>
          </div>
          <div className="px-3 py-2 text-center">
            <dt className="text-xs text-muted">已成交</dt>
            <dd className="text-lg font-semibold text-ink tabular-nums">{seller.soldCount}</dd>
          </div>
        </dl>

        {contact ? (
          <div className="space-y-2 rounded-lg border border-accent/20 bg-accent/8 p-3">
            <p className="text-xs font-medium text-accent">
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
          <div className="flex gap-2.5 rounded-lg border border-dashed border-border bg-canvas px-3 py-2.5">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
            <p className="text-xs leading-relaxed text-muted">
              发起预约并由卖家确认后解锁校内联系方式（微信 / 手机号），平台不公开展示个人信息。
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
