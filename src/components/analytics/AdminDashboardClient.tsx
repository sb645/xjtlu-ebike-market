"use client";

import type { LicenseType } from "@prisma/client";
import type { EChartsCoreOption } from "echarts/core";
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  CircleCheck,
  CircleX,
  ClipboardList,
  Download,
  ExternalLink,
  FileClock,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  Minus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  AdminAuditLogsPanel,
  AdminUsersPanel,
  AdminVehiclesPanel,
  CSV_EXPORT_SUCCESS_MESSAGE,
  downloadAdminCsv,
  type AdminExportType,
} from "@/components/analytics/AdminGovernancePanels";
import {
  areaGradient,
  BrandPriceBoxplotChart,
  CampusSupplyDemandChart,
  CHART_COLORS,
  chartAxisBase,
  chartGridBase,
  chartLegendBase,
  chartTooltipBase,
  formatAxisPrice,
  toPercentPoints,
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
  Reveal,
  SlidingTabPill,
  SpotlightCard,
} from "@/components/motion/MotionPrimitives";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  focusRingClass,
  Input,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  CAMPUS_ZONE_FULL_LABELS,
  LICENSE_TYPE_LABELS,
  PRICING_ANOMALY_HIGH_RATIO,
  PRICING_ANOMALY_LOW_RATIO,
} from "@/lib/constants/xjtlu";
import { cn, formatDateKeyShanghai, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type {
  AdminDashboardDto,
  AgeRetentionScatterDto,
  AnalyticsRange,
  FunnelStepDto,
  InsightCardDto,
  KpiDeltaDto,
  PendingAnomalyItemDto,
  TrendPointDto,
} from "@/types/analytics";

const RANGE_OPTIONS: ReadonlyArray<{ value: AnalyticsRange; label: string; short: string }> = [
  { value: "7d", label: "近 7 天", short: "7D" },
  { value: "30d", label: "近 30 天", short: "30D" },
  { value: "90d", label: "近 90 天", short: "90D" },
  { value: "180d", label: "近 6 个月", short: "6M" },
];

/** Midnight → Iris → Violet → Orchid progression for 4-step funnels. */
const FUNNEL_COLORS = ["#010544", "#2e1a8c", "#6d28d9", "#ce57c1"] as const;

const rangeLabel = (range: AnalyticsRange) =>
  RANGE_OPTIONS.find((option) => option.value === range)?.label ?? range;

const nf = (value: number) => value.toLocaleString("zh-CN");

type AdminView = "overview" | "vehicles" | "users" | "audit";

const VIEW_TABS: ReadonlyArray<{ key: AdminView; label: string; icon: LucideIcon }> = [
  { key: "overview", label: "数据大盘", icon: LayoutDashboard },
  { key: "vehicles", label: "车辆与定价审核", icon: ShieldCheck },
  { key: "users", label: "用户管理", icon: Users },
  { key: "audit", label: "审计日志", icon: FileClock },
];

const EXPORT_LABELS: Record<AdminExportType, string> = {
  vehicles: "导出车辆 CSV",
  orders: "导出订单 CSV",
};

interface Notice {
  tone: "success" | "error";
  message: string;
}

export interface AdminDashboardClientProps {
  initialData: AdminDashboardDto;
}

export function AdminDashboardClient({ initialData }: AdminDashboardClientProps) {
  const [data, setData] = useState(initialData);
  const [pendingRange, setPendingRange] = useState<AnalyticsRange | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSeq = useRef(0);
  const [view, setView] = useState<AdminView>("overview");
  const [vehiclesPreset, setVehiclesPreset] = useState<{ moderation: "ALL" | "PENDING_REVIEW"; nonce: number }>({
    moderation: "ALL",
    nonce: 0,
  });
  const [exporting, setExporting] = useState<AdminExportType | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [viewTouched, setViewTouched] = useState(false);
  const noticeTimer = useRef<number | null>(null);
  const tabsId = useId();

  function selectView(next: AdminView) {
    setView(next);
    setViewTouched(true);
  }

  const activeRange = pendingRange ?? data.range;
  const loading = pendingRange !== null;

  function showNotice(next: Notice) {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    setNotice(next);
    noticeTimer.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimer.current = null;
    }, next.tone === "success" ? 6000 : 10000);
  }

  async function exportCsv(type: AdminExportType) {
    if (exporting) return;
    setExporting(type);
    try {
      const { filename } = await downloadAdminCsv(type, data.range);
      showNotice({ tone: "success", message: `${CSV_EXPORT_SUCCESS_MESSAGE} · ${filename}` });
    } catch (err) {
      showNotice({
        tone: "error",
        message: err instanceof Error ? err.message : "CSV 导出失败，请稍后重试",
      });
    } finally {
      setExporting(null);
    }
  }

  function refreshOverview() {
    void loadRange(data.range);
  }

  function openReviewQueue() {
    setVehiclesPreset((prev) => ({ moderation: "PENDING_REVIEW", nonce: prev.nonce + 1 }));
    selectView("vehicles");
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = VIEW_TABS.findIndex((t) => t.key === view);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = VIEW_TABS[(index + delta + VIEW_TABS.length) % VIEW_TABS.length];
    if (!next) return;
    selectView(next.key);
    document.getElementById(`${tabsId}-tab-${next.key}`)?.focus();
  }

  async function loadRange(range: AnalyticsRange) {
    const seq = ++requestSeq.current;
    setPendingRange(range);
    setError(null);
    try {
      const next = await apiFetch<AdminDashboardDto>(`/api/v1/analytics/admin?range=${range}`);
      if (seq !== requestSeq.current) return;
      setData(next);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(
        err instanceof ApiClientError ? err.message : "数据加载失败，请检查网络后重试",
      );
    } finally {
      if (seq === requestSeq.current) setPendingRange(null);
    }
  }

  return (
    <div className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}>
      {/* Top bar */}
      <MotionSection
        as="header"
        trigger="mount"
        className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="midnight">
              <ShieldCheck aria-hidden="true" />
              管理员
            </Badge>
            <Badge variant="accent" pulse>
              实时聚合
            </Badge>
          </div>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink sm:text-[36px]">全站数据大盘</h1>
          <p className="text-sm text-muted">
            统计口径：<span className="text-ink">{rangeLabel(data.range)}</span> · 生成于{" "}
            <span className="tabular-nums">{formatDateTimeShanghai(data.generatedAt)}</span>
            （北京时间）
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <ExportButtons exporting={exporting} range={data.range} onExport={(t) => void exportCsv(t)} />
            <div
              role="radiogroup"
              aria-label="统计时间范围"
              className="relative isolate inline-flex rounded-xl border border-border/80 bg-white/80 p-1 shadow-[0_1px_2px_rgba(1,5,68,0.05)] backdrop-blur"
            >
              {RANGE_OPTIONS.map((option) => {
                const selected = option.value === activeRange;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={option.short}
                    onClick={() => {
                      if (option.value !== activeRange) void loadRange(option.value);
                    }}
                    className={cn(
                      "relative h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-200",
                      focusRingClass,
                      selected ? "text-white delay-75" : "text-muted hover:text-ink",
                    )}
                  >
                    {selected ? (
                      <SlidingTabPill
                        layoutId={`${tabsId}-range-pill`}
                        radius={8}
                        className="z-0 bg-[linear-gradient(180deg,#121a78,#010544)] shadow-[0_6px_14px_-6px_rgba(1,5,68,0.75)]"
                      />
                    ) : null}
                    <span className="relative z-10">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p aria-live="polite" className="h-4 text-xs text-muted">
            {loading ? (
              <span className="inline-flex items-center gap-1.5">
                <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-iris" />
                正在加载{rangeLabel(activeRange)}数据…
              </span>
            ) : null}
          </p>
        </div>
      </MotionSection>

      <div
        role="tablist"
        aria-label="管理控制台视图"
        className="relative isolate -mx-4 flex gap-1 overflow-x-auto border-b border-border/80 px-4 sm:mx-0 sm:px-0"
      >
        {VIEW_TABS.map((tab) => {
          const selected = tab.key === view;
          const Icon = tab.icon;
          const count = tab.key === "vehicles" ? data.pendingAnomalies.length : 0;
          return (
            <button
              key={tab.key}
              id={`${tabsId}-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={selected ? `${tabsId}-panel-${tab.key}` : undefined}
              tabIndex={selected ? 0 : -1}
              onKeyDown={onTabKeyDown}
              onClick={() => selectView(tab.key)}
              className={cn(
                "group relative inline-flex h-12 shrink-0 items-center gap-2 px-3 text-sm font-medium whitespace-nowrap transition-colors duration-200",
                focusRingClass,
                selected ? "text-brand" : "text-muted hover:text-ink",
              )}
            >
              {selected ? (
                <SlidingTabPill
                  layoutId={`${tabsId}-view-pill`}
                  radius={2}
                  className="inset-x-2 top-auto bottom-0 h-0.5 bg-gradient-to-r from-iris via-orchid to-accent"
                />
              ) : null}
              <Icon
                aria-hidden="true"
                className={cn("size-4 transition-colors", selected ? "text-iris" : "text-muted group-hover:text-ink")}
              />
              {tab.label}
              {count > 0 ? (
                <Badge variant="warning" className="tabular-nums">
                  {count}
                </Badge>
              ) : null}
            </button>
          );
        })}
      </div>

      {notice ? (
        <div
          role={notice.tone === "success" ? "status" : "alert"}
          className={cn(
            "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            notice.tone === "success"
              ? "border-accent/25 bg-accent/8 text-accent-strong"
              : "border-danger/20 bg-danger/8 text-danger",
          )}
        >
          <span className="flex items-start gap-2">
            {notice.tone === "success" ? (
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CircleX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            )}
            <span className="break-all">{notice.message}</span>
          </span>
          <button
            type="button"
            aria-label="关闭提示"
            onClick={() => setNotice(null)}
            className={cn("rounded p-0.5 opacity-70 hover:opacity-100", focusRingClass)}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger/8 px-4 py-3 text-sm text-danger"
        >
          <span className="flex items-center gap-2">
            <TriangleAlert aria-hidden="true" className="size-4" />
            {error}（当前仍显示{rangeLabel(data.range)}数据）
          </span>
          <Button variant="outline" size="sm" onClick={() => void loadRange(activeRange)}>
            <RefreshCw aria-hidden="true" />
            重试
          </Button>
        </div>
      ) : null}

      {view === "overview" ? (
        <div
          id={`${tabsId}-panel-overview`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-overview`}
          aria-busy={loading || undefined}
          className={cn("space-y-6 transition-opacity", loading && "pointer-events-none opacity-60")}
        >
          <KpiRow data={data} />
          <InsightsRow insights={data.insights} />

          <section aria-label="核心图表" className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              className="lg:col-span-2"
              title="上架、成交与撮合成交额趋势"
              description="柱：每日新增上架与成交笔数（右轴）；线：每日撮合成交额（左轴）。缺失日期按 0 补齐。"
              meta={`${rangeLabel(data.range)} · n=${data.trend.reduce((sum, p) => sum + p.completedDeals, 0)} 笔成交`}
            >
              <TrendChart points={data.trend} />
            </ChartCard>

            <AgeRetentionCard scatter={data.ageRetention} />

            <ChartCard
              title="主流品牌价格箱线图"
              description="成交与在售价格的五数概括，红点为离群价格；样本 n<3 的品牌单独标注。"
              meta={`${data.brandBoxplots.filter((b) => !b.insufficient).length} 个品牌可绘制`}
            >
              <BrandPriceBoxplotChart items={data.brandBoxplots} height={300} />
            </ChartCard>

            <ChartCard
              title="两校区及四大公寓供需对比"
              description="供给 = 校区与各宿舍区在售车辆；需求 = 预约 + 收藏次数。"
              meta={`在售 n=${data.campusSupplyDemand.reduce((s, c) => s + c.activeSupply, 0)}`}
            >
              <CampusSupplyDemandChart items={data.campusSupplyDemand} height={300} />
            </ChartCard>

            <ChartCard
              title="去重行为转化漏斗"
              description="按（访客，车辆）去重并排除卖家自浏览：浏览 → 收藏 → 发起预约 → 完成成交。"
              meta={`起点 n=${nf(data.funnel[0]?.count ?? 0)}`}
            >
              <FunnelBlock steps={data.funnel} />
            </ChartCard>
          </section>

          <AnomalyTable
            items={data.pendingAnomalies}
            range={data.range}
            exporting={exporting}
            onExport={(t) => void exportCsv(t)}
            onOpenQueue={openReviewQueue}
            onResolved={(message) => {
              showNotice({ tone: "success", message });
              refreshOverview();
            }}
          />
        </div>
      ) : (
        <div
          id={`${tabsId}-panel-${view}`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-${view}`}
        >
          <Reveal key={view} active={viewTouched}>
            {view === "vehicles" ? (
              <AdminVehiclesPanel
                key={vehiclesPreset.nonce}
                initialModerationStatus={vehiclesPreset.moderation}
                onDataChanged={refreshOverview}
              />
            ) : view === "users" ? (
              <AdminUsersPanel onDataChanged={refreshOverview} />
            ) : (
              <AdminAuditLogsPanel />
            )}
          </Reveal>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 CSV export                                 */
/* -------------------------------------------------------------------------- */

function ExportButtons({
  exporting,
  range,
  onExport,
  size = "md",
}: {
  exporting: AdminExportType | null;
  range: AnalyticsRange;
  onExport: (type: AdminExportType) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(EXPORT_LABELS) as AdminExportType[]).map((type) => (
        <Button
          key={type}
          variant="outline"
          size={size}
          loading={exporting === type}
          loadingText="正在导出…"
          disabled={exporting !== null && exporting !== type}
          title={`按${rangeLabel(range)}导出（UTF-8 BOM，已防公式注入）`}
          onClick={() => onExport(type)}
          className={size === "md" ? "h-10" : undefined}
        >
          <Download aria-hidden="true" />
          {EXPORT_LABELS[type]}
        </Button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   KPIs                                     */
/* -------------------------------------------------------------------------- */

function DeltaLine({ delta, format = nf }: { delta: KpiDeltaDto; format?: (v: number) => string }) {
  if (delta.previous === null) {
    return <span className="text-muted">上期暂无数据</span>;
  }
  const abs = delta.absoluteDelta ?? delta.current - delta.previous;
  const tone = abs > 0 ? "text-accent-strong" : abs < 0 ? "text-danger" : "text-muted";
  const Icon = abs > 0 ? ArrowUpRight : abs < 0 ? ArrowDownRight : Minus;
  const sign = abs > 0 ? "+" : abs < 0 ? "−" : "±";
  const absText = `${sign}${format(Math.abs(abs))}`;

  if (delta.smallBase || delta.previous < 5) {
    return (
      <span className={cn("inline-flex items-center gap-0.5", tone)}>
        <Icon aria-hidden="true" className="size-3.5" />
        较上期 {absText}
        <span className="ml-1 text-muted">（基数 &lt;5 不算百分比）</span>
      </span>
    );
  }
  const pct = ((delta.current - delta.previous) / delta.previous) * 100;
  return (
    <span className={cn("inline-flex items-center gap-0.5", tone)}>
      <Icon aria-hidden="true" className="size-3.5" />
      较上期 {sign}
      {Math.abs(pct).toFixed(1)}%<span className="ml-1 text-muted">（{absText}）</span>
    </span>
  );
}

function KpiCard({
  label,
  value,
  unit,
  footer,
}: {
  label: string;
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

function KpiRow({ data }: { data: AdminDashboardDto }) {
  const { kpis } = data;
  const sell = kpis.sellThrough30dRate;
  const sellRate =
    sell.cohortSize > 0
      ? (sell.soldWithin30d / sell.cohortSize) * 100
      : sell.rate !== null
        ? toPercentPoints(sell.rate)
        : null;
  const users = kpis.activeUsers;

  return (
    <FadeInStagger
      as="section"
      aria-label="核心指标"
      className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6"
    >
      <KpiCard
        label="在售车辆"
        value={<AnimatedNumber value={kpis.activeListings.current} />}
        unit="辆"
        footer={<DeltaLine delta={kpis.activeListings} />}
      />
      <KpiCard
        label="周期成交量"
        value={<AnimatedNumber value={kpis.completedDeals.current} />}
        unit="笔"
        footer={<DeltaLine delta={kpis.completedDeals} />}
      />
      <KpiCard
        label="撮合成交额"
        value={<AnimatedNumber value={Math.round(kpis.facilitatedGmv.current)} prefix="¥" />}
        footer={<DeltaLine delta={kpis.facilitatedGmv} format={formatPrice} />}
      />
      <KpiCard
        label="中位成交周期"
        value={
          kpis.medianDaysToSell.value !== null ? (
            <AnimatedNumber value={kpis.medianDaysToSell.value} decimals={1} />
          ) : (
            "—"
          )
        }
        unit={kpis.medianDaysToSell.value !== null ? "天" : undefined}
        footer={
          kpis.medianDaysToSell.sampleSize < 3
            ? `样本不足 · n=${kpis.medianDaysToSell.sampleSize}`
            : `上架 → 成交 · n=${kpis.medianDaysToSell.sampleSize}`
        }
      />
      <KpiCard
        label="30 天售出率"
        value={sellRate !== null ? <AnimatedNumber value={sellRate} decimals={1} /> : "—"}
        unit={sellRate !== null ? "%" : undefined}
        footer={`${nf(sell.soldWithin30d)} / ${nf(sell.cohortSize)} 辆 · n=${nf(sell.cohortSize)}`}
      />
      <KpiCard
        label="活跃用户结构"
        value={
          <>
            <AnimatedNumber value={users.totalBuyers} /> / <AnimatedNumber value={users.totalSellers} />
          </>
        }
        footer={
          <>
            买家 / 卖家 · 本期新增{" "}
            <span className="font-medium text-ink">{nf(users.newUsersInRange)}</span>
          </>
        }
      />
    </FadeInStagger>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Auto insights                                */
/* -------------------------------------------------------------------------- */

const INSIGHT_TONE: Record<InsightCardDto["tone"], { text: string; badge: "brand" | "accent" | "warning"; label: string }> = {
  brand: { text: "xj-gradient-text-deep", badge: "brand", label: "趋势" },
  accent: { text: "text-accent-strong", badge: "accent", label: "机会" },
  warning: { text: "text-warning", badge: "warning", label: "关注" },
};

function InsightsRow({ insights }: { insights: InsightCardDto[] }) {
  return (
    <section aria-labelledby="insights-heading" className="space-y-3">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-iris text-white shadow-[0_6px_14px_-8px_rgba(1,5,68,0.8)]"
        >
          <TrendingUp className="size-3.5" />
        </span>
        <h2 id="insights-heading" className="text-lg font-semibold tracking-[-0.01em] text-ink">
          自动业务洞察
        </h2>
        <span className="text-xs text-muted">基于聚合规则生成，均附样本量</span>
      </div>
      {insights.length === 0 ? (
        <Card>
          <EmptyState
            size="compact"
            title="本期暂无显著结论"
            description="样本积累到一定规模后，系统会自动生成可解释的业务洞察。"
          />
        </Card>
      ) : (
        <FadeInStagger as="ul" inView className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {insights.map((insight) => {
            const tone = INSIGHT_TONE[insight.tone];
            return (
              <FadeInItem as="li" key={insight.id} className="flex">
                <SpotlightCard className="flex w-full">
                <Card className="h-full w-full gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={tone.badge}>{tone.label}</Badge>
                    <span className="text-xs text-muted tabular-nums">n={nf(insight.sampleSize)}</span>
                  </div>
                  <p className={cn("text-[26px] font-semibold tracking-[-0.03em] tabular-nums", tone.text)}>
                    {insight.metricHighlight}
                  </p>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-ink">{insight.title}</p>
                    <p className="text-sm leading-relaxed text-muted">{insight.summary}</p>
                  </div>
                </Card>
                </SpotlightCard>
              </FadeInItem>
            );
          })}
        </FadeInStagger>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Chart cards                                 */
/* -------------------------------------------------------------------------- */

function ChartCard({
  title,
  description,
  meta,
  action,
  className,
  children,
}: {
  title: string;
  description: string;
  meta?: string;
  action?: ReactNode;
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
            <div className="flex shrink-0 items-center gap-2">
              {action}
              {meta ? (
                <Badge variant="neutral" className="tabular-nums">
                  {meta}
                </Badge>
              ) : null}
            </div>
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </MotionSection>
  );
}

function TrendChart({ points }: { points: TrendPointDto[] }) {
  const option = useMemo<EChartsCoreOption>(() => {
    const labels = points.map((p) => formatDateKeyShanghai(p.date).slice(5));
    return {
      grid: { ...chartGridBase, top: 44 },
      legend: { ...chartLegendBase, data: ["新增上架", "成交笔数", "撮合成交额"] },
      tooltip: {
        ...chartTooltipBase,
        formatter: (params: Array<{ dataIndex: number }>) => {
          const p = points[params[0]?.dataIndex ?? -1];
          if (!p) return "";
          return (
            tooltipTitle(formatDateKeyShanghai(p.date)) +
            tooltipRow(CHART_COLORS.lavender, "新增上架", `${p.listings} 辆`) +
            tooltipRow(CHART_COLORS.accent, "成交笔数", `${p.completedDeals} 笔`) +
            tooltipRow(CHART_COLORS.brand, "撮合成交额", formatPrice(p.facilitatedGmv)) +
            tooltipFootnote(
              p.completedDeals > 0
                ? `单笔均价 ${formatPrice(p.facilitatedGmv / p.completedDeals)} · n=${p.completedDeals}`
                : "当日无成交 · n=0",
            )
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
          name: "成交额",
          nameTextStyle: { ...chartAxisBase.nameTextStyle, color: CHART_COLORS.brand },
          axisLabel: { ...chartAxisBase.axisLabel, formatter: formatAxisPrice },
        },
        {
          ...chartAxisBase,
          type: "value",
          name: "笔 / 辆",
          minInterval: 1,
          nameTextStyle: { ...chartAxisBase.nameTextStyle, color: CHART_COLORS.accent },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "新增上架",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 14,
          barGap: "15%",
          data: points.map((p) => p.listings),
          itemStyle: { color: verticalGradient("#ddd9f0", CHART_COLORS.lavender), borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "成交笔数",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 14,
          data: points.map((p) => p.completedDeals),
          itemStyle: { color: verticalGradient("#2dd4bf", CHART_COLORS.accent), borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "撮合成交额",
          type: "line",
          yAxisIndex: 0,
          smooth: 0.25,
          // Monotone smoothing never overshoots between points (no fake dips below 0).
          smoothMonotone: "x",
          symbol: "none",
          data: points.map((p) => p.facilitatedGmv),
          lineStyle: { color: CHART_COLORS.brand, width: 2.5 },
          itemStyle: { color: CHART_COLORS.brand },
          areaStyle: { color: areaGradient(CHART_COLORS.violet, 0.22) },
          z: 3,
        },
      ],
    };
  }, [points]);

  if (points.length === 0) {
    return <EmptyState size="compact" title="该时间范围内暂无数据" />;
  }
  const totalGmv = points.reduce((sum, p) => sum + p.facilitatedGmv, 0);
  return (
    <EChartBox
      option={option}
      height={320}
      ariaLabel={`每日上架、成交与撮合成交额双轴趋势图，区间累计成交额 ${formatPrice(totalGmv)}`}
    />
  );
}

/* ----------------------------- Age × retention ---------------------------- */

const LICENSE_COLORS: Record<LicenseType, string> = {
  GREEN_PLATE: CHART_COLORS.accent,
  TEMP_WHITE_PLATE: CHART_COLORS.violet,
  NO_PLATE: CHART_COLORS.muted,
};

function AgeRetentionCard({ scatter }: { scatter: AgeRetentionScatterDto }) {
  const [byLicense, setByLicense] = useState(false);
  const groupId = useId();

  const { option, slope } = useMemo(() => {
    const points = scatter.points.map((p) => ({
      ...p,
      pct:
        p.originalPrice > 0 ? (p.agreedPrice / p.originalPrice) * 100 : toPercentPoints(p.retentionRate),
    }));
    const trend = scatter.trendLine.map(([x, y]) => [x, toPercentPoints(y)] as [number, number]);
    const first = trend[0];
    const last = trend[trend.length - 1];
    const fitted =
      first && last && last[0] !== first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : null;
    const yMax = Math.max(100, ...points.map((p) => Math.ceil(p.pct / 10) * 10));

    const pointSeries = byLicense
      ? (Object.keys(LICENSE_COLORS) as LicenseType[]).map((license) => ({
          name: LICENSE_TYPE_LABELS[license],
          type: "scatter",
          symbolSize: 8,
          data: points
            .filter((p) => p.licenseType === license)
            .map((p) => ({ value: [p.ageMonths, p.pct], meta: p })),
          itemStyle: { color: withAlpha(LICENSE_COLORS[license], 0.65) },
        }))
      : [
          {
            name: "成交车辆",
            type: "scatter",
            symbolSize: 8,
            data: points.map((p) => ({ value: [p.ageMonths, p.pct], meta: p })),
            itemStyle: {
              color: withAlpha(CHART_COLORS.violet, 0.55),
              borderColor: withAlpha(CHART_COLORS.surface, 0.9),
              borderWidth: 1,
            },
          },
        ];

    const trendColor = byLicense ? CHART_COLORS.orchid : CHART_COLORS.accent;

    const opt: EChartsCoreOption = {
      grid: { ...chartGridBase, top: 44 },
      legend: { ...chartLegendBase, show: byLicense },
      tooltip: {
        ...chartTooltipBase,
        trigger: "item",
        formatter: (params: { seriesName: string; data: { meta?: (typeof points)[number] }; value: number[] }) => {
          const meta = params.data?.meta;
          if (!meta) {
            return (
              tooltipTitle("线性趋势") +
              tooltipRow(trendColor, `车龄 ${params.value[0]} 个月`, `${params.value[1].toFixed(1)}%`)
            );
          }
          return (
            tooltipTitle(`${meta.brand} ${meta.model}`) +
            tooltipRow(CHART_COLORS.muted, "车龄", `${meta.ageMonths} 个月`) +
            tooltipRow(CHART_COLORS.violet, "保值率", `${meta.pct.toFixed(1)}%`) +
            tooltipRow(CHART_COLORS.muted, "成交价 / 原价", `${formatPrice(meta.agreedPrice)} / ${formatPrice(meta.originalPrice)}`) +
            tooltipFootnote(LICENSE_TYPE_LABELS[meta.licenseType])
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "value",
        name: "车龄（月）",
        nameLocation: "middle",
        nameGap: 26,
        min: 0,
        minInterval: 1,
      },
      yAxis: {
        ...chartAxisBase,
        type: "value",
        name: "保值率",
        min: 0,
        max: yMax,
        axisLabel: { ...chartAxisBase.axisLabel, formatter: "{value}%" },
      },
      series: [
        ...pointSeries,
        {
          name: "线性趋势",
          type: "line",
          data: trend,
          symbol: "none",
          smooth: false,
          lineStyle: { color: trendColor, type: "dashed", width: 2 },
          itemStyle: { color: trendColor },
          z: 4,
        },
      ],
    };
    return { option: opt, slope: fitted };
  }, [scatter, byLicense]);

  return (
    <ChartCard
      title="车龄 × 保值率"
      description="每个点为一笔成交（保值率 = 成交价 ÷ 原价），虚线为线性回归趋势。"
      meta={`n=${scatter.sampleSize}`}
      action={
        <div
          role="radiogroup"
          aria-label="散点分组"
          className="relative isolate inline-flex rounded-lg border border-border/80 bg-canvas p-0.5"
        >
          {[
            { value: false, label: "全部" },
            { value: true, label: "按牌照" },
          ].map((opt) => {
            const checked = byLicense === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setByLicense(opt.value)}
                className={cn(
                  "relative h-6 rounded-md px-2 text-xs font-medium transition-colors duration-200",
                  focusRingClass,
                  checked ? "text-brand" : "text-muted hover:text-ink",
                )}
              >
                {checked ? (
                  <SlidingTabPill
                    layoutId={`${groupId}-scatter-pill`}
                    radius={6}
                    className="z-0 bg-white shadow-[0_1px_2px_rgba(1,5,68,0.12)] ring-1 ring-border/80"
                  />
                ) : null}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>
      }
    >
      {scatter.points.length < 3 ? (
        <EmptyState
          size="compact"
          title="成交样本不足"
          description={`至少需要 3 笔成交才能拟合趋势（当前 n=${scatter.sampleSize}）。`}
        />
      ) : (
        <div className="space-y-2">
          <EChartBox
            option={option}
            height={300}
            ariaLabel={`车龄与保值率散点图，样本 ${scatter.sampleSize} 笔${slope !== null ? `，车龄每增加 1 个月保值率约变化 ${slope.toFixed(2)} 个百分点` : ""}`}
          />
          {slope !== null ? (
            <p className="text-xs text-muted tabular-nums">
              趋势：车龄每增加 1 个月，保值率约{" "}
              <span className="font-medium text-ink">
                {slope < 0 ? "下降" : "上升"} {Math.abs(slope).toFixed(2)} 个百分点
              </span>
              ，即一年约 {Math.abs(slope * 12).toFixed(1)} 个百分点。
            </p>
          ) : null}
        </div>
      )}
    </ChartCard>
  );
}

/* --------------------------------- Funnel --------------------------------- */

function FunnelBlock({ steps }: { steps: FunnelStepDto[] }) {
  const option = useMemo<EChartsCoreOption>(() => {
    return {
      tooltip: {
        ...chartTooltipBase,
        trigger: "item",
        formatter: (params: { dataIndex: number }) => {
          const step = steps[params.dataIndex];
          if (!step) return "";
          const prev = steps[params.dataIndex - 1];
          const top = steps[0];
          return (
            tooltipTitle(step.label) +
            tooltipRow(CHART_COLORS.brand, "去重人次", nf(step.count)) +
            (prev && prev.count > 0
              ? tooltipRow(CHART_COLORS.muted, "环节转化", `${((step.count / prev.count) * 100).toFixed(1)}%`)
              : "") +
            (top && top.count > 0 && params.dataIndex > 0
              ? tooltipRow(CHART_COLORS.muted, "总体转化", `${((step.count / top.count) * 100).toFixed(1)}%`)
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
        title="暂无行为数据"
        description="产生浏览、收藏或预约后会自动计算转化漏斗。"
      />
    );
  }
  const last = steps[steps.length - 1];
  const overall = last ? (last.count / top.count) * 100 : null;

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
      <EChartBox
        option={option}
        height={260}
        ariaLabel={`去重行为转化漏斗：${steps.map((s) => `${s.label}${s.count}`).join("，")}，总体转化率 ${overall?.toFixed(1)}%`}
      />
      <dl className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 text-sm">
        {steps.slice(1).map((step, index) => {
          const prev = steps[index];
          const rate = prev && prev.count > 0 ? (step.count / prev.count) * 100 : null;
          return (
            <div key={step.key} className="flex items-center justify-between gap-2 px-3 py-2">
              <dt className="text-xs text-muted">
                {prev?.label} → {step.label}
              </dt>
              <dd className="font-medium text-ink tabular-nums">
                {rate !== null ? `${rate.toFixed(1)}%` : "—"}
              </dd>
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-2 bg-gradient-to-br from-iris/[0.07] to-orchid/[0.07] px-3 py-2">
          <dt className="text-xs font-medium text-ink">总体转化</dt>
          <dd className="font-semibold text-iris tabular-nums">
            {overall !== null ? `${overall.toFixed(2)}%` : "—"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ------------------------------ Anomaly table ----------------------------- */

function AnomalyTable({
  items,
  range,
  exporting,
  onExport,
  onOpenQueue,
  onResolved,
}: {
  items: PendingAnomalyItemDto[];
  range: AnalyticsRange;
  exporting: AdminExportType | null;
  onExport: (type: AdminExportType) => void;
  onOpenQueue: () => void;
  onResolved: (message: string) => void;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [rowError, setRowError] = useState<{ id: string; message: string; conflict: boolean } | null>(null);

  async function moderate(item: PendingAnomalyItemDto, action: "APPROVE" | "REJECT", actionReason?: string) {
    setPendingId(item.id);
    setRowError(null);
    try {
      await apiFetch(`/api/v1/admin/vehicles/${item.id}/moderate`, {
        method: "POST",
        body: { action, ...(actionReason ? { reason: actionReason } : {}) },
      });
      setRejectingId(null);
      setReason("");
      onResolved(
        action === "APPROVE"
          ? `「${item.title}」已通过审核并恢复上架展示，操作已写入审计日志。`
          : `「${item.title}」已驳回，卖家将看到驳回原因，操作已写入审计日志。`,
      );
    } catch (err) {
      const conflict = err instanceof ApiClientError && err.status === 409;
      setRowError({
        id: item.id,
        message: err instanceof ApiClientError ? err.message : "审核操作失败，请稍后重试",
        conflict,
      });
      if (conflict) onResolved("该车辆状态已被其他操作更新，已刷新为最新数据。");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-flex size-7 items-center justify-center rounded-lg bg-warning/10 text-warning ring-1 ring-warning/15"
              >
                <TriangleAlert className="size-3.5" />
              </span>
              <CardTitle>异常定价待核查预警</CardTitle>
              <Badge variant={items.length > 0 ? "warning" : "neutral"} className="tabular-nums">
                {items.length} 条
              </Badge>
            </div>
            <CardDescription>
              挂牌价低于原价 {Math.round(PRICING_ANOMALY_LOW_RATIO * 100)}% 或高于{" "}
              {Math.round(PRICING_ANOMALY_HIGH_RATIO * 100)}% 时自动标记；可直接通过上架或填写原因驳回。
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onOpenQueue}>
              <ClipboardList aria-hidden="true" />
              完整审核队列
            </Button>
            <ExportButtons exporting={exporting} range={range} onExport={onExport} size="sm" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {items.length === 0 ? (
          <EmptyState
            size="compact"
            icon={ShieldCheck}
            title="暂无待核查车辆"
            description="所有在架车辆的定价均处于合理区间。"
          />
        ) : (
          <div className="overflow-x-auto border-t border-border/70">
            <table className="w-full min-w-[1080px] text-sm">
              <thead className="bg-canvas text-xs font-medium text-muted">
                <tr className="h-10 text-left">
                  <th scope="col" className="sticky left-0 z-10 bg-canvas px-3 pl-5 font-medium">
                    车辆
                  </th>
                  <th scope="col" className="px-3 font-medium">交割校区</th>
                  <th scope="col" className="px-3 font-medium">卖家</th>
                  <th scope="col" className="px-3 text-right font-medium">挂牌价</th>
                  <th scope="col" className="px-3 text-right font-medium">原价</th>
                  <th scope="col" className="px-3 text-right font-medium">挂牌 / 原价</th>
                  <th scope="col" className="px-3 font-medium">异常原因</th>
                  <th scope="col" className="px-3 font-medium">发布时间</th>
                  <th scope="col" className="px-3 pr-5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const ratio = item.originalPrice > 0 ? item.askingPrice / item.originalPrice : null;
                  const flagged =
                    ratio !== null &&
                    (ratio < PRICING_ANOMALY_LOW_RATIO || ratio > PRICING_ANOMALY_HIGH_RATIO);
                  const busy = pendingId === item.id;
                  const rejecting = rejectingId === item.id;
                  const tooShort = reason.trim().length < 2;
                  const err = rowError?.id === item.id ? rowError : null;
                  return (
                    <tr key={item.id} className="group h-11 align-top transition-colors hover:bg-canvas">
                      <td className="sticky left-0 z-10 max-w-64 bg-surface px-3 py-2 pl-5 transition-colors group-hover:bg-canvas">
                        <p className="truncate font-medium text-ink">{item.title}</p>
                        <p className="truncate text-xs text-muted">
                          {item.brand} {item.model}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                        {CAMPUS_ZONE_FULL_LABELS[item.campusZone]}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-ink">{item.sellerName}</td>
                      <td className="px-3 py-2.5 text-right font-medium text-ink tabular-nums">
                        {formatPrice(item.askingPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted tabular-nums">
                        {formatPrice(item.originalPrice)}
                      </td>
                      <td
                        className={cn(
                          "px-3 py-2.5 text-right tabular-nums",
                          flagged ? "font-semibold text-danger" : "text-ink",
                        )}
                      >
                        {ratio !== null ? `${(ratio * 100).toFixed(0)}%` : "—"}
                      </td>
                      <td className="max-w-56 px-3 py-2.5 text-xs leading-relaxed text-warning">
                        {item.anomalyReason ?? "定价偏离常规区间"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-muted tabular-nums">
                        {formatDateTimeShanghai(item.createdAt)}
                      </td>
                      <td className="px-3 py-2 pr-5 text-right">
                        {rejecting ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!tooShort) void moderate(item, "REJECT", reason.trim());
                            }}
                            className="ml-auto flex w-64 flex-col gap-2 rounded-xl border border-danger/20 bg-danger/4 p-2.5 text-left"
                          >
                            <Input
                              autoFocus
                              value={reason}
                              maxLength={200}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="驳回原因（必填，≥ 2 字）"
                              aria-label={`驳回「${item.title}」的原因`}
                              aria-invalid={reason.length > 0 && tooShort ? true : undefined}
                              className="h-8 text-xs"
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() => setRejectingId(null)}
                              >
                                取消
                              </Button>
                              <Button type="submit" size="sm" variant="danger" loading={busy} disabled={tooShort}>
                                确认驳回
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              loading={busy}
                              disabled={pendingId !== null && !busy}
                              onClick={() => void moderate(item, "APPROVE")}
                            >
                              <BadgeCheck aria-hidden="true" />
                              通过上架
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={pendingId !== null}
                              className="hover:text-danger"
                              onClick={() => {
                                setRejectingId(item.id);
                                setReason("");
                                setRowError(null);
                              }}
                            >
                              驳回
                            </Button>
                            <Link
                              href={`/vehicles/${item.id}`}
                              className={cn(
                                "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface hover:text-iris",
                                focusRingClass,
                              )}
                            >
                              查看详情
                              <ExternalLink aria-hidden="true" className="size-3.5" />
                            </Link>
                          </div>
                        )}
                        {err ? (
                          <p role="alert" className="mt-1 text-right text-xs text-danger">
                            {err.conflict ? "操作冲突（409）：" : ""}
                            {err.message}
                          </p>
                        ) : null}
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
