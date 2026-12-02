"use client";

import type { EChartsCoreOption } from "echarts/core";
import {
  ArrowLeft,
  BarChart3,
  ExternalLink,
  Filter,
  LoaderCircle,
  PencilLine,
  Plus,
  RefreshCw,
  Store,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  areaGradient,
  CHART_COLORS,
  chartAxisBase,
  chartGridBase,
  chartLegendBase,
  chartTooltipBase,
  formatAxisPrice,
  tooltipFootnote,
  tooltipRow,
  tooltipTitle,
  verticalGradient,
  withAlpha,
} from "@/components/analytics/PublicInsightsCharts";
import { EChartBox } from "@/components/charts/EChartBox";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import {
  AnimatedNumber,
  FadeInItem,
  FadeInStagger,
  MotionSection,
  SpotlightCard,
} from "@/components/motion/MotionPrimitives";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  focusRingClass,
  ModerationStatusBadge,
  VehicleStatusBadge,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { cn, formatDateKeyShanghai, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type { FunnelStepDto } from "@/types/analytics";
import type {
  SellerDailyActivityPointDto,
  SellerDashboardDto,
  SellerDashboardVehicleRowDto,
} from "@/types/admin";

const nf = (value: number) => value.toLocaleString("zh-CN");

const fmtRate = (value: number | null, digits = 1) =>
  value !== null && Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";

const fmtDays = (value: number | null) =>
  value !== null && Number.isFinite(value) ? value.toFixed(1) : null;

/** Signed price deviation vs peers: `+12.3%` / `−8.1%`. */
function formatDiff(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

/** Midnight → Iris → Violet → Orchid progression for 4-step funnels. */
const FUNNEL_COLORS = ["#010544", "#2e1a8c", "#6d28d9", "#ce57c1"] as const;

export interface SellerDashboardClientProps {
  initialData: SellerDashboardDto;
}

export function SellerDashboardClient({ initialData }: SellerDashboardClientProps) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  async function refresh() {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    try {
      const next = await apiFetch<SellerDashboardDto>("/api/v1/analytics/seller");
      if (seq !== requestSeq.current) return;
      setData(next);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(err instanceof ApiClientError ? err.message : "数据刷新失败，请检查网络后重试");
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }

  return (
    <div className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}>
      <MotionSection
        as="header"
        trigger="mount"
        className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="space-y-2">
          <nav aria-label="面包屑" className="flex items-center gap-2 text-xs text-muted">
            <Link
              href="/seller"
              className={cn("rounded hover:text-iris hover:underline", focusRingClass)}
            >
              卖家工作台
            </Link>
            <span aria-hidden="true">/</span>
            <Badge variant="orchid">
              <BarChart3 aria-hidden="true" />
              卖家经营看板
            </Badge>
          </nav>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink sm:text-[36px]">我的经营数据</h1>
          <p className="text-sm text-muted">
            统计口径：本人全部挂牌车辆 · 生成于{" "}
            <span className="tabular-nums">{formatDateTimeShanghai(data.generatedAt)}</span>
            （北京时间）
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/seller" className={buttonVariants({ variant: "ghost" })}>
              <ArrowLeft aria-hidden="true" />
              返回工作台
            </Link>
            <Button variant="outline" loading={loading} onClick={() => void refresh()}>
              {loading ? null : <RefreshCw aria-hidden="true" />}
              刷新数据
            </Button>
            <Link href="/seller/new" className={buttonVariants({ variant: "primary" })}>
              <Plus aria-hidden="true" />
              发布新车辆
            </Link>
          </div>
          <p aria-live="polite" className="h-4 text-xs text-muted">
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-iris" />
                正在重新聚合经营数据…
              </span>
            ) : null}
          </p>
        </div>
      </MotionSection>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger/8 px-4 py-3 text-sm text-danger"
        >
          <span className="flex items-center gap-2">
            <TriangleAlert aria-hidden="true" className="size-4" />
            {error}（当前仍显示上次加载的数据）
          </span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" />
            重试
          </Button>
        </div>
      ) : null}

      <div
        aria-busy={loading || undefined}
        className={cn("space-y-6 transition-opacity", loading && "pointer-events-none opacity-60")}
      >
        {data.kpis.totalListings === 0 ? (
          <EmptyState
            icon={Store}
            title="还没有挂牌车辆"
            description="发布第一辆闲置电动车后，这里会展示浏览、收藏、预约转化与定价对比等经营数据。"
            action={
              <Link href="/seller/new" className={buttonVariants({ variant: "primary" })}>
                <Plus aria-hidden="true" />
                发布新车辆
              </Link>
            }
          />
        ) : (
          <>
            <SellerKpiRow kpis={data.kpis} />

            <section aria-label="经营图表" className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                className="lg:col-span-2"
                title="挂牌价 vs 同类参考中位价"
                description="同类 = 同品牌型号在平台的成交与在售价格中位数；偏离过大会影响曝光与成交速度。"
                meta={`${data.priceComparison.length} 辆`}
              >
                <PriceComparisonChart items={data.priceComparison} />
              </ChartCard>

              <ChartCard
                title="个人转化漏斗"
                description="按（访客，车辆）去重并排除本人自浏览：浏览 → 收藏 → 预约 → 成交。"
                meta={`起点 n=${nf(data.funnel[0]?.count ?? 0)}`}
              >
                <SellerFunnel steps={data.funnel} />
              </ChartCard>

              <ChartCard
                title="近 30 天浏览与预约活跃趋势"
                description="线：每日去重浏览（左轴）；柱：每日新发起预约（右轴）。北京时间按日补齐。"
                meta={`预约 n=${nf(data.dailyActivity.reduce((s, p) => s + p.reservations, 0))}`}
              >
                <DailyActivityChart points={data.dailyActivity} />
              </ChartCard>
            </section>

            <VehiclePerformanceTable vehicles={data.vehicles} />
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                    KPIs                                    */
/* -------------------------------------------------------------------------- */

function KpiCard({
  label,
  value,
  unit,
  footer,
}: {
  label: string;
  /** Plain text or animated numerals (text content stays tabular-number only). */
  value: ReactNode;
  unit?: string;
  footer: ReactNode;
}) {
  return (
    <FadeInItem className="flex">
      <SpotlightCard className="flex w-full">
        <Card className="w-full gap-2 p-5">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-gradient-to-br from-iris to-orchid" />
            <p className="text-xs font-medium text-muted">{label}</p>
          </div>
          <p className="flex items-baseline gap-1">
            <span className="text-[26px] font-semibold tracking-[-0.03em] text-brand tabular-nums sm:text-[30px]">
              {value}
            </span>
            {unit ? <span className="text-sm text-muted">{unit}</span> : null}
          </p>
          <p className="text-xs leading-relaxed text-muted tabular-nums">{footer}</p>
        </Card>
      </SpotlightCard>
    </FadeInItem>
  );
}

function SellerKpiRow({ kpis }: { kpis: SellerDashboardDto["kpis"] }) {
  const sellerDays = fmtDays(kpis.sellerMedianDaysToSell);
  const platformDays = fmtDays(kpis.platformMedianDaysToSell);
  const daysGap =
    kpis.sellerMedianDaysToSell !== null && kpis.platformMedianDaysToSell !== null
      ? kpis.sellerMedianDaysToSell - kpis.platformMedianDaysToSell
      : null;

  return (
    <FadeInStagger
      as="section"
      aria-label="经营核心指标"
      className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6"
    >
      <KpiCard
        label="在售车辆 / 总挂牌"
        value={
          <>
            <AnimatedNumber value={kpis.activeListings} /> / <AnimatedNumber value={kpis.totalListings} />
          </>
        }
        unit="辆"
        footer={`已预订 ${nf(kpis.reservedListings)} · 已成交 ${nf(kpis.soldListings)}`}
      />
      <KpiCard
        label="累计撮合成交额"
        value={<AnimatedNumber value={Math.round(kpis.facilitatedGmv)} prefix="¥" />}
        footer={`${nf(kpis.soldListings)} 笔成交`}
      />
      <KpiCard
        label="去重浏览量"
        value={<AnimatedNumber value={kpis.totalViews} />}
        unit="次"
        footer="已排除本人自浏览"
      />
      <KpiCard
        label="累计收藏数"
        value={<AnimatedNumber value={kpis.totalFavorites} />}
        unit="次"
        footer="买家加入收藏夹次数"
      />
      <KpiCard
        label="预约数 & 转化率"
        value={<AnimatedNumber value={kpis.totalReservations} />}
        unit="次"
        footer={
          <>
            浏览 → 预约{" "}
            <span className="font-medium text-ink">{fmtRate(kpis.viewToReservationRate)}</span>
          </>
        }
      />
      <KpiCard
        label="个人中位成交周期"
        value={sellerDays ?? "暂无成交"}
        unit={sellerDays !== null ? "天" : undefined}
        footer={
          <>
            平台中位 {platformDays !== null ? `${platformDays} 天` : "—"}
            {daysGap !== null && Math.abs(daysGap) >= 0.05 ? (
              <span className={cn("ml-1 font-medium", daysGap < 0 ? "text-accent-strong" : "text-warning")}>
                （{daysGap < 0 ? "快" : "慢"} {Math.abs(daysGap).toFixed(1)} 天）
              </span>
            ) : null}
          </>
        }
      />
    </FadeInStagger>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Charts                                   */
/* -------------------------------------------------------------------------- */

function ChartCard({
  title,
  description,
  meta,
  className,
  children,
}: {
  title: string;
  description: string;
  meta?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <MotionSection as="div" className={cn("min-w-0", className)}>
      <Card className="h-full min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="h-4 w-1 rounded-full bg-gradient-to-b from-iris to-orchid" />
                <CardTitle>{title}</CardTitle>
              </div>
              <CardDescription>{description}</CardDescription>
            </div>
            {meta ? (
              <Badge variant="neutral" className="shrink-0 tabular-nums">
                {meta}
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </MotionSection>
  );
}

function PriceComparisonChart({ items }: { items: SellerDashboardDto["priceComparison"] }) {
  const option = useMemo<EChartsCoreOption>(() => {
    const dense = items.length > 6;
    return {
      grid: { ...chartGridBase, top: 44 },
      legend: { ...chartLegendBase, data: ["我的挂牌价", "同类参考中位价"] },
      tooltip: {
        ...chartTooltipBase,
        axisPointer: { type: "shadow", shadowStyle: { color: withAlpha(CHART_COLORS.violet, 0.06) } },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const item = items[params[0]?.dataIndex ?? -1];
          if (!item) return "";
          return (
            tooltipTitle(item.label) +
            tooltipRow(CHART_COLORS.brand, "我的挂牌价", formatPrice(item.askingPrice)) +
            tooltipRow(
              CHART_COLORS.orchid,
              "同类参考中位价",
              item.peerMedianPrice !== null ? formatPrice(item.peerMedianPrice) : "样本不足",
            ) +
            tooltipFootnote(
              item.diffPercent !== null
                ? `较同类中位 ${formatDiff(item.diffPercent)}`
                : "同类样本不足，暂无参考价",
            )
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "category",
        data: items.map((item) => item.label),
        splitLine: { show: false },
        axisLabel: {
          ...chartAxisBase.axisLabel,
          interval: 0,
          rotate: dense ? 30 : 0,
          width: dense ? 96 : 120,
          overflow: "truncate",
        },
      },
      yAxis: {
        ...chartAxisBase,
        type: "value",
        name: "价格",
        axisLabel: { ...chartAxisBase.axisLabel, formatter: formatAxisPrice },
      },
      series: [
        {
          name: "我的挂牌价",
          type: "bar",
          barMaxWidth: 24,
          barGap: "20%",
          data: items.map((item) => item.askingPrice),
          itemStyle: { color: verticalGradient("#2a2f9e", CHART_COLORS.brand), borderRadius: [6, 6, 0, 0] },
        },
        {
          name: "同类参考中位价",
          type: "bar",
          barMaxWidth: 24,
          data: items.map((item) => item.peerMedianPrice ?? "-"),
          itemStyle: {
            color: verticalGradient(withAlpha(CHART_COLORS.orchid, 0.55), withAlpha(CHART_COLORS.violet, 0.3)),
            borderRadius: [6, 6, 0, 0],
          },
        },
      ],
    };
  }, [items]);

  if (items.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={BarChart3}
        title="暂无可对比的车辆"
        description="在售或已成交车辆会与同品牌型号的平台中位价对比。"
      />
    );
  }

  const comparable = items.filter((item) => item.diffPercent !== null);
  return (
    <div className="space-y-2">
      <EChartBox
        option={option}
        height={items.length > 6 ? 320 : 280}
        ariaLabel={`挂牌价与同类参考中位价分组柱状图，共 ${items.length} 辆，其中 ${comparable.length} 辆有同类参考价`}
      />
      {comparable.length < items.length ? (
        <p className="text-xs text-muted tabular-nums">
          {items.length - comparable.length} 辆车同类样本不足（n&lt;3），暂不显示参考中位价。
        </p>
      ) : null}
    </div>
  );
}

function SellerFunnel({ steps }: { steps: FunnelStepDto[] }) {
  const option = useMemo<EChartsCoreOption>(() => {
    return {
      tooltip: {
        ...chartTooltipBase,
        trigger: "item",
        formatter: (params: { dataIndex: number }) => {
          const step = steps[params.dataIndex];
          if (!step) return "";
          const prev = steps[params.dataIndex - 1];
          return (
            tooltipTitle(step.label) +
            tooltipRow(CHART_COLORS.brand, "去重次数", nf(step.count)) +
            (prev && prev.count > 0
              ? tooltipRow(CHART_COLORS.muted, "环节转化", `${((step.count / prev.count) * 100).toFixed(1)}%`)
              : "")
          );
        },
      },
      series: [
        {
          type: "funnel",
          sort: "none",
          left: "8%",
          right: "8%",
          top: 8,
          bottom: 8,
          minSize: "22%",
          maxSize: "100%",
          gap: 3,
          label: {
            show: true,
            position: "inside",
            fontSize: 12,
            formatter: (params: { name: string; value: number }) => `${params.name}  ${nf(params.value)}`,
          },
          labelLine: { show: false },
          itemStyle: { borderWidth: 0 },
          emphasis: { label: { fontWeight: 600 } },
          data: steps.map((step, index) => ({
            name: step.label,
            value: step.count,
            itemStyle: { color: FUNNEL_COLORS[index] ?? CHART_COLORS.orchid },
            label: { color: index < 3 ? "#ffffff" : CHART_COLORS.ink },
          })),
        },
      ],
    };
  }, [steps]);

  const top = steps[0];
  if (!top || top.count === 0) {
    return (
      <EmptyState
        size="compact"
        icon={Filter}
        title="暂无买家行为数据"
        description="车辆被浏览、收藏或预约后会自动计算你的个人转化漏斗。"
      />
    );
  }
  const last = steps[steps.length - 1];
  const overall = last ? (last.count / top.count) * 100 : null;

  return (
    <div className="space-y-3">
      <EChartBox
        option={option}
        height={240}
        ariaLabel={`个人转化漏斗：${steps.map((s) => `${s.label}${s.count}`).join("，")}，总体转化率 ${overall?.toFixed(1)}%`}
      />
      <dl className="grid grid-cols-2 divide-border/70 overflow-hidden rounded-xl border border-border/80 text-sm sm:grid-cols-4 sm:divide-x">
        {steps.slice(1).map((step, index) => {
          const prev = steps[index];
          const rate = prev && prev.count > 0 ? (step.count / prev.count) * 100 : null;
          return (
            <div key={step.key} className="flex flex-col gap-0.5 px-3 py-2">
              <dt className="text-xs text-muted">
                {prev?.label} → {step.label}
              </dt>
              <dd className="font-medium text-ink tabular-nums">{rate !== null ? `${rate.toFixed(1)}%` : "—"}</dd>
            </div>
          );
        })}
        <div className="flex flex-col gap-0.5 bg-gradient-to-br from-iris/[0.07] to-orchid/[0.07] px-3 py-2">
          <dt className="text-xs font-medium text-ink">总体转化</dt>
          <dd className="font-semibold text-iris tabular-nums">
            {overall !== null ? `${overall.toFixed(2)}%` : "—"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function DailyActivityChart({ points }: { points: SellerDailyActivityPointDto[] }) {
  const option = useMemo<EChartsCoreOption>(() => {
    const labels = points.map((p) => (/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : formatDateKeyShanghai(p.date)).slice(5));
    return {
      grid: { ...chartGridBase, top: 44 },
      legend: { ...chartLegendBase, data: ["去重浏览", "新发起预约"] },
      tooltip: {
        ...chartTooltipBase,
        formatter: (params: Array<{ dataIndex: number }>) => {
          const p = points[params[0]?.dataIndex ?? -1];
          if (!p) return "";
          return (
            tooltipTitle(/^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : formatDateKeyShanghai(p.date)) +
            tooltipRow(CHART_COLORS.brand, "去重浏览", `${nf(p.views)} 次`) +
            tooltipRow(CHART_COLORS.accent, "新发起预约", `${nf(p.reservations)} 次`)
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "category",
        data: labels,
        splitLine: { show: false },
        axisLabel: { ...chartAxisBase.axisLabel, hideOverlap: true },
      },
      yAxis: [
        {
          ...chartAxisBase,
          type: "value",
          name: "浏览",
          minInterval: 1,
          nameTextStyle: { ...chartAxisBase.nameTextStyle, color: CHART_COLORS.brand },
        },
        {
          ...chartAxisBase,
          type: "value",
          name: "预约",
          minInterval: 1,
          nameTextStyle: { ...chartAxisBase.nameTextStyle, color: CHART_COLORS.accent },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "新发起预约",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 12,
          data: points.map((p) => p.reservations),
          itemStyle: { color: verticalGradient("#2dd4bf", CHART_COLORS.accent), borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "去重浏览",
          type: "line",
          yAxisIndex: 0,
          smooth: 0.25,
          // Monotone smoothing never overshoots between points (no fake dips below 0).
          smoothMonotone: "x",
          symbol: "none",
          data: points.map((p) => p.views),
          lineStyle: { color: CHART_COLORS.brand, width: 2.5 },
          itemStyle: { color: CHART_COLORS.brand },
          areaStyle: { color: areaGradient(CHART_COLORS.violet, 0.24) },
          z: 3,
        },
      ],
    };
  }, [points]);

  const totalViews = points.reduce((s, p) => s + p.views, 0);
  const totalReservations = points.reduce((s, p) => s + p.reservations, 0);
  if (points.length === 0 || (totalViews === 0 && totalReservations === 0)) {
    return (
      <EmptyState
        size="compact"
        title="近 30 天暂无活跃记录"
        description="车辆被浏览或预约后，这里会按天展示活跃趋势。"
      />
    );
  }
  return (
    <EChartBox
      option={option}
      height={292}
      ariaLabel={`近 30 天浏览与预约趋势图，累计去重浏览 ${totalViews} 次，新发起预约 ${totalReservations} 次`}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                         Per-vehicle performance table                      */
/* -------------------------------------------------------------------------- */

function DiffCell({ row }: { row: SellerDashboardVehicleRowDto }) {
  if (row.peerMedianPrice === null || row.priceDiffPercent === null) {
    return <span className="text-xs text-muted">样本不足</span>;
  }
  const diff = row.priceDiffPercent;
  return (
    <div className="flex flex-col items-end">
      <span className="text-ink tabular-nums">{formatPrice(row.peerMedianPrice)}</span>
      <span
        className={cn(
          "text-xs font-medium tabular-nums",
          diff > 0 ? "text-warning" : diff < 0 ? "text-accent-strong" : "text-muted",
        )}
      >
        {diff > 0 ? "高于" : diff < 0 ? "低于" : "持平"}
        {diff !== 0 ? ` ${Math.abs(diff).toFixed(1)}%` : ""}
      </span>
    </div>
  );
}

function VehiclePerformanceTable({ vehicles }: { vehicles: SellerDashboardVehicleRowDto[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle>单车经营表现明细</CardTitle>
              <Badge variant="neutral" className="tabular-nums">
                {vehicles.length} 辆
              </Badge>
            </div>
            <CardDescription>
              浏览已按访客去重并排除本人；转化率 = 预约 ÷ 浏览。偏离同类中位价过高时可考虑调价。
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {vehicles.length === 0 ? (
          <EmptyState size="compact" icon={Store} title="暂无车辆数据" />
        ) : (
          <div className="overflow-x-auto border-t border-border/70">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="bg-canvas text-xs font-medium text-muted">
                <tr className="h-10 text-left">
                  <th scope="col" className="sticky left-0 z-10 bg-canvas px-3 pl-5 font-medium">
                    车辆
                  </th>
                  <th scope="col" className="px-3 font-medium">状态</th>
                  <th scope="col" className="px-3 text-right font-medium">挂牌价</th>
                  <th scope="col" className="px-3 text-right font-medium">同类中位 / 偏离</th>
                  <th scope="col" className="px-3 text-right font-medium">浏览</th>
                  <th scope="col" className="px-3 text-right font-medium">收藏</th>
                  <th scope="col" className="px-3 text-right font-medium">预约</th>
                  <th scope="col" className="px-3 text-right font-medium">浏览→预约</th>
                  <th scope="col" className="px-3 text-right font-medium">周期</th>
                  <th scope="col" className="px-3 pr-5 text-right font-medium">
                    <span className="sr-only">操作</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vehicles.map((v) => {
                  const editable = v.status === "AVAILABLE" || v.status === "OFF_SHELF";
                  return (
                    <tr key={v.id} className="group h-11 transition-colors hover:bg-canvas">
                      <td className="sticky left-0 z-10 max-w-64 bg-surface px-3 py-2 pl-5 transition-colors group-hover:bg-canvas">
                        <Link
                          href={`/vehicles/${v.id}`}
                          className={cn(
                            "inline-flex max-w-full items-center gap-1 truncate rounded font-medium text-ink hover:text-iris hover:underline",
                            focusRingClass,
                          )}
                        >
                          <span className="truncate">{v.title}</span>
                          <ExternalLink aria-hidden="true" className="size-3 shrink-0 text-muted" />
                        </Link>
                        <p className="truncate text-xs text-muted">
                          {v.brand} {v.model} · 发布于{" "}
                          <span className="tabular-nums">{formatDateTimeShanghai(v.createdAt).slice(0, 10)}</span>
                        </p>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <VehicleStatusBadge status={v.status} />
                          {v.moderationStatus !== "APPROVED" ? (
                            <ModerationStatusBadge status={v.moderationStatus} />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <p className="font-medium text-ink tabular-nums">
                          {formatPrice(v.agreedPrice ?? v.askingPrice)}
                        </p>
                        <p className="text-xs text-muted tabular-nums">
                          {v.agreedPrice !== null ? (
                            <>成交价 · 挂牌 {formatPrice(v.askingPrice)}</>
                          ) : (
                            <span className="line-through">{formatPrice(v.originalPrice)}</span>
                          )}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <DiffCell row={v} />
                      </td>
                      <td className="px-3 text-right text-ink tabular-nums">{nf(v.viewCount)}</td>
                      <td className="px-3 text-right text-ink tabular-nums">{nf(v.favoriteCount)}</td>
                      <td className="px-3 text-right text-ink tabular-nums">{nf(v.reservationCount)}</td>
                      <td className="px-3 text-right font-medium text-ink tabular-nums">
                        {fmtRate(v.viewToReservationRate)}
                      </td>
                      <td className="px-3 text-right text-xs whitespace-nowrap text-muted tabular-nums">
                        {v.status === "SOLD" && v.daysToSell !== null ? (
                          <>
                            <span className="font-medium text-iris">{v.daysToSell.toFixed(1)}</span> 天售出
                          </>
                        ) : (
                          <>
                            已挂 <span className="font-medium text-ink">{nf(v.daysListed)}</span> 天
                          </>
                        )}
                      </td>
                      <td className="px-3 pr-5 text-right">
                        {editable ? (
                          <Link
                            href={`/seller/${v.id}/edit`}
                            className={buttonVariants({ variant: "ghost", size: "sm" })}
                          >
                            <PencilLine aria-hidden="true" />
                            调价编辑
                          </Link>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
