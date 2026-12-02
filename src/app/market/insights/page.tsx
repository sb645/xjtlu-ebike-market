import type { Metadata } from "next";
import { BatteryCharging, Info, type LucideIcon, ScrollText } from "lucide-react";
import Link from "next/link";
import {
  BrandPriceBoxplotChart,
  CampusSupplyDemandChart,
} from "@/components/analytics/PublicInsightsCharts";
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
  description: "西浦校内二手电动车脱敏行情：品牌价格分布、五区供需热度与保值率对比。",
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

export default async function MarketInsightsPage() {
  const insights = await getPublicMarketInsights();
  const { headline } = insights;

  const kpis: Array<{ label: string; value: string; unit?: string; caption: string }> = [
    {
      label: "在售车辆",
      value: headline.activeListings.toLocaleString("zh-CN"),
      unit: "辆",
      caption: "当前可预约的上架车辆",
    },
    {
      label: "累计成交",
      value: headline.completedDeals.toLocaleString("zh-CN"),
      unit: "笔",
      caption: "完成线下交割的订单",
    },
    {
      label: "成交中位价",
      value: headline.medianDealPrice !== null ? formatPrice(headline.medianDealPrice) : "样本不足",
      caption: "全部已成交车辆的中位成交价",
    },
    {
      label: "中位售出周期",
      value:
        headline.medianDaysToSell !== null ? headline.medianDaysToSell.toFixed(1) : "样本不足",
      unit: headline.medianDaysToSell !== null ? "天" : undefined,
      caption: "从上架到成交的中位天数",
    },
  ];

  const licenseRows = toRetentionRows(insights.licenseRetention);
  const batteryRows = toRetentionRows(insights.batteryRetention);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">西浦校园二手电动车行情</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            面向全体师生公开的全站聚合指标，帮助你判断「这个价格合不合理」「哪个校区好出手」。
          </p>
        </div>
        <div className="flex flex-col items-start gap-1.5 lg:items-end">
          <Badge variant="outline" className="gap-1.5">
            <Info aria-hidden="true" />
            基于校内平台模拟与实时数据的脱敏统计
          </Badge>
          <p className="text-xs text-muted tabular-nums">
            更新于 {formatDateTimeShanghai(insights.generatedAt)}（北京时间）
          </p>
        </div>
      </header>

      {/* Headline KPIs */}
      <section aria-label="核心指标" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="gap-2 p-5">
            <p className="text-xs font-medium text-muted">{kpi.label}</p>
            <p className="flex items-baseline gap-1">
              <span
                className={cn(
                  "font-semibold text-ink tabular-nums",
                  kpi.value === "样本不足" ? "text-lg text-muted" : "text-2xl sm:text-3xl",
                )}
              >
                {kpi.value}
              </span>
              {kpi.unit ? <span className="text-sm text-muted">{kpi.unit}</span> : null}
            </p>
            <p className="text-xs text-muted">{kpi.caption}</p>
          </Card>
        ))}
      </section>

      {/* Charts */}
      <section aria-label="行情图表" className="grid gap-4 lg:grid-cols-2">
        <Card>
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

        <Card>
          <CardHeader>
            <CardTitle>西浦五区供需热度</CardTitle>
            <CardDescription>
              供给 = 各校区在售车辆数；需求 = 该校区车辆收到的预约与收藏总数。需求明显高于供给的校区更好出手。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CampusSupplyDemandChart items={insights.campusSupplyDemand} />
          </CardContent>
        </Card>
      </section>

      {/* Retention comparisons */}
      <section aria-labelledby="retention-heading" className="space-y-4">
        <div className="space-y-1">
          <h2 id="retention-heading" className="text-lg font-semibold text-ink">
            牌照类型 &amp; 电池类型保值率对比
          </h2>
          <p className="text-sm text-muted">
            保值率 = 成交价 ÷ 购入原价，取中位数；每组样本不足 3 笔时不给出结论。
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <RetentionGroup title="按牌照类型" icon={ScrollText} rows={licenseRows} />
          <RetentionGroup title="按电池类型" icon={BatteryCharging} rows={batteryRows} />
        </div>
      </section>

      <Card className="flex-row flex-wrap items-center justify-between gap-3 px-5 py-4">
        <p className="text-sm text-muted">看好了行情？回到市场大厅按品牌、校区筛选在售车辆。</p>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          前往市场大厅
        </Link>
      </Card>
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
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon aria-hidden="true" className="size-4 text-brand" />
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">暂无成交样本</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {rows.map((row) => {
              const retention =
                !row.insufficient && row.medianRetention !== null
                  ? Math.min(Math.max(toPercentPoints(row.medianRetention), 0), 100)
                  : null;
              return (
                <li key={row.key} className="space-y-2 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-ink">
                      {row.label}
                      {best?.key === row.key && rows.length > 1 ? (
                        <Badge variant="accent">保值最佳</Badge>
                      ) : null}
                    </span>
                    <span className="text-xs text-muted tabular-nums">n={row.sampleSize}</span>
                  </div>
                  {retention === null ? (
                    <p className="text-sm text-muted">样本不足（n&lt;3），暂不给出结论</p>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-xl font-semibold text-ink tabular-nums">
                          {retention.toFixed(1)}%
                          <span className="ml-1 text-xs font-normal text-muted">中位保值率</span>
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
                        className="h-1.5 w-full overflow-hidden rounded-full bg-canvas ring-1 ring-border"
                      >
                        <div
                          className={cn(
                            "h-full rounded-full",
                            best?.key === row.key ? "bg-accent" : "bg-brand/60",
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
