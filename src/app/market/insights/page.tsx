import type { Metadata } from "next";
import {
  ArrowRight,
  BatteryCharging,
  CalendarClock,
  Handshake,
  Info,
  type LucideIcon,
  ScrollText,
  Store,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import {
  BrandPriceBoxplotChart,
  CampusSupplyDemandChart,
} from "@/components/analytics/PublicInsightsCharts";
import { MidnightAurora } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import {
  AnimatedNumber,
  BorderBeam,
  FadeInItem,
  FadeInStagger,
  MotionSection,
  SpotlightCard,
} from "@/components/motion/MotionPrimitives";
import {
  Badge,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import { getPublicMarketInsights } from "@/server/services/market.service";
import type { PublicMarketInsightsDto } from "@/types/analytics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "校园行情 · XJTLU 二手电动车平台",
  description: "西浦校内二手电动车脱敏行情：品牌价格分布、两校区及四大公寓供需热度与保值率对比。",
};

/** Ratio (0.62) or percentage points (62) → percentage points. */
function toPercentPoints(value: number): number {
  return Math.abs(value) <= 1.5 ? value * 100 : value;
}

interface RetentionRow {
  key: string;
  label: string;
  sampleSize: number;
  insufficient: boolean;
  medianRetention: number | null;
  medianPrice: number | null;
}

function toRetentionRows(
  rows: PublicMarketInsightsDto["licenseRetention"] | PublicMarketInsightsDto["batteryRetention"],
): RetentionRow[] {
  return rows.map((row) => ({
    key: "licenseType" in row ? row.licenseType : row.batteryType,
    label: row.label,
    sampleSize: row.sampleSize,
    insufficient: row.insufficient || row.sampleSize < 3,
    medianRetention: row.medianRetention,
    medianPrice: row.medianPrice,
  }));
}

interface HeadlineKpi {
  label: string;
  icon: LucideIcon;
  /** null → 「样本不足」 */
  value: number | null;
  decimals?: number;
  prefix?: string;
  unit?: string;
  caption: string;
}

export default async function MarketInsightsPage() {
  const insights = await getPublicMarketInsights();
  const { headline } = insights;

  const kpis: HeadlineKpi[] = [
    {
      label: "在售车辆",
      icon: Store,
      value: headline.activeListings,
      unit: "辆",
      caption: "当前可预约的上架车辆",
    },
    {
      label: "累计成交",
      icon: Handshake,
      value: headline.completedDeals,
      unit: "笔",
      caption: "完成线下交割的订单",
    },
    {
      label: "成交中位价",
      icon: Wallet,
      value: headline.medianDealPrice,
      prefix: "¥",
      caption: "全部已成交车辆的中位成交价",
    },
    {
      label: "中位售出周期",
      icon: CalendarClock,
      value: headline.medianDaysToSell,
      decimals: 1,
      unit: "天",
      caption: "从上架到成交的中位天数",
    },
  ];

  const licenseRows = toRetentionRows(insights.licenseRetention);
  const batteryRows = toRetentionRows(insights.batteryRetention);

  return (
    <div className={cn(PAGE_CONTAINER, "space-y-10 py-6 sm:py-10")}>
      <MotionSection
        as="header"
        trigger="mount"
        className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            Campus Market Insights · 公开行情
          </p>
          <h1 className="text-[30px] font-semibold tracking-[-0.03em] text-ink sm:text-[40px] sm:leading-[1.1]">
            西浦校园二手电动车<span className="xj-gradient-text-deep">行情</span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-[15px]">
            面向全体师生公开的全站聚合指标，帮助你判断「这个价格合不合理」「哪个校区好出手」。
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 lg:items-end">
          <Badge variant="outline" className="gap-1.5 shadow-[0_1px_2px_rgba(1,5,68,0.05)]">
            <Info aria-hidden="true" className="text-iris" />
            基于校内平台模拟与实时数据的脱敏统计
          </Badge>
          <p className="text-xs text-muted tabular-nums">
            更新于 {formatDateTimeShanghai(insights.generatedAt)}（北京时间）
          </p>
        </div>
      </MotionSection>

      {/* Headline KPIs */}
      <FadeInStagger as="section" aria-label="核心指标" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <FadeInItem key={kpi.label} className="flex">
              <SpotlightCard className="flex w-full">
                <Card className="w-full gap-2 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted">{kpi.label}</p>
                    <span
                      aria-hidden="true"
                      className="inline-flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-iris/10 to-orchid/10 text-iris ring-1 ring-iris/10"
                    >
                      <Icon className="size-4" />
                    </span>
                  </div>
                  <p className="flex items-baseline gap-1">
                    {kpi.value !== null ? (
                      <AnimatedNumber
                        value={kpi.value}
                        decimals={kpi.decimals ?? 0}
                        prefix={kpi.prefix}
                        className="text-[26px] font-semibold tracking-[-0.03em] text-brand sm:text-[32px]"
                      />
                    ) : (
                      <span className="text-lg font-semibold text-muted">样本不足</span>
                    )}
                    {kpi.unit && kpi.value !== null ? (
                      <span className="text-sm text-muted">{kpi.unit}</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted">{kpi.caption}</p>
                </Card>
              </SpotlightCard>
            </FadeInItem>
          );
        })}
      </FadeInStagger>

      {/* Charts */}
      <section aria-label="行情图表" className="grid gap-4 lg:grid-cols-2">
        <MotionSection as="div" className="min-w-0">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>主流品牌价格分布</CardTitle>
              <CardDescription>
                箱体为 Q1–Q3，中线为中位价，须线为正常区间；红点为离群价格。样本 n&lt;3 的品牌不绘制。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BrandPriceBoxplotChart items={insights.brandBoxplots} />
            </CardContent>
          </Card>
        </MotionSection>

        <MotionSection as="div" className="min-w-0" delay={0.06}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle>两校区及四大公寓供需热度</CardTitle>
              <CardDescription>
                供给 = 校区与各宿舍区在售车辆数；需求 = 对应车辆收到的预约与收藏总数。需求明显高于供给的区域更好出手。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CampusSupplyDemandChart items={insights.campusSupplyDemand} />
            </CardContent>
          </Card>
        </MotionSection>
      </section>

      {/* Retention comparisons */}
      <section aria-labelledby="retention-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="retention-heading" className="text-xl font-semibold tracking-[-0.02em] text-ink">
            牌照类型 &amp; 电池类型保值率对比
          </h2>
          <p className="text-sm text-muted">
            保值率 = 成交价 ÷ 购入原价，取中位数；每组样本不足 3 笔时不给出结论。
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <MotionSection as="div">
            <RetentionGroup title="按牌照类型" icon={ScrollText} rows={licenseRows} />
          </MotionSection>
          <MotionSection as="div" delay={0.06}>
            <RetentionGroup title="按电池类型" icon={BatteryCharging} rows={batteryRows} />
          </MotionSection>
        </div>
      </section>

      <MotionSection as="div">
        <div className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-brand px-6 py-7 text-white shadow-[0_30px_70px_-40px_rgba(1,5,68,0.85)] sm:px-8">
          <MidnightAurora latticeClassName="opacity-[0.07]" />
          <BorderBeam radius={24} size={200} duration={12} />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-lg font-semibold tracking-[-0.01em]">
                看好了<span className="xj-gradient-text">行情</span>？
              </p>
              <p className="text-sm text-white/70">回到市场大厅按品牌、校区筛选在售车辆。</p>
            </div>
            <Link href="/" className={cn(buttonVariants({ variant: "light" }), "self-start sm:self-auto")}>
              前往市场大厅
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </MotionSection>
    </div>
  );
}

function RetentionGroup({
  title,
  icon: Icon,
  rows,
}: {
  title: string;
  icon: LucideIcon;
  rows: RetentionRow[];
}) {
  const best = rows
    .filter((row) => !row.insufficient && row.medianRetention !== null)
    .reduce<RetentionRow | null>(
      (top, row) =>
        top === null || toPercentPoints(row.medianRetention!) > toPercentPoints(top.medianRetention!)
          ? row
          : top,
      null,
    );

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex size-7 items-center justify-center rounded-lg bg-iris/[0.08] text-iris"
          >
            <Icon className="size-4" />
          </span>
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">暂无成交样本</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => {
              const retention =
                !row.insufficient && row.medianRetention !== null
                  ? Math.min(Math.max(toPercentPoints(row.medianRetention), 0), 100)
                  : null;
              const isBest = best?.key === row.key && rows.length > 1;
              return (
                <li
                  key={row.key}
                  className={cn(
                    "space-y-2.5 rounded-xl border px-4 py-3.5",
                    isBest ? "border-accent/25 bg-accent/[0.04]" : "border-border/70 bg-canvas/50",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">
                      {row.label}
                      {isBest ? (
                        <Badge variant="accent" pulse>
                          保值最佳
                        </Badge>
                      ) : null}
                    </span>
                    <span className="text-xs text-muted tabular-nums">n={row.sampleSize}</span>
                  </div>
                  {retention === null ? (
                    <p className="text-sm text-muted">样本不足（n&lt;3），暂不给出结论</p>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-2xl font-semibold tracking-[-0.02em] text-brand tabular-nums">
                          {retention.toFixed(1)}%
                          <span className="ml-1 text-xs font-normal tracking-normal text-muted">中位保值率</span>
                        </span>
                        <span className="text-sm text-ink tabular-nums">
                          {row.medianPrice !== null ? formatPrice(row.medianPrice) : "—"}
                          <span className="ml-1 text-xs text-muted">中位成交价</span>
                        </span>
                      </div>
                      <div
                        role="meter"
                        aria-label={`${row.label}中位保值率`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Number(retention.toFixed(1))}
                        className="h-2 w-full overflow-hidden rounded-full bg-border/60"
                      >
                        <div
                          className={cn(
                            "h-full rounded-full",
                            isBest
                              ? "bg-gradient-to-r from-[#0d9488] to-[#2dd4bf]"
                              : "bg-gradient-to-r from-brand via-iris to-orchid",
                          )}
                          style={{ width: `${retention}%` }}
                        />
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
