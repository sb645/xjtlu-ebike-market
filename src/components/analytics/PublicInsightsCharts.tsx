"use client";

import type { EChartsCoreOption } from "echarts/core";
import { BarChart3, Building2 } from "lucide-react";
import { useMemo } from "react";
import { CHART_PALETTE, EChartBox } from "@/components/charts/EChartBox";
import { EmptyState } from "@/components/ui";
import type { BrandBoxplotItemDto, CampusSupplyDemandItemDto } from "@/types/analytics";
import { formatPrice } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*            Shared chart chrome (ui-design-spec §6.2 / §6.3 verbatim)        */
/* -------------------------------------------------------------------------- */

export const CHART_COLORS = {
  brand: CHART_PALETTE[0],
  accent: CHART_PALETTE[1],
  warning: CHART_PALETTE[2],
  danger: CHART_PALETTE[3],
  muted: CHART_PALETTE[4],
  ink: "#0f172a",
  border: "#e2e8f0",
  surface: "#ffffff",
  pointer: "#94a3b8",
} as const;

export const chartAxisBase = {
  axisLine: { lineStyle: { color: CHART_COLORS.border } },
  axisTick: { show: false },
  axisLabel: { color: CHART_COLORS.muted, fontSize: 11 },
  splitLine: { lineStyle: { color: CHART_COLORS.border, type: "dashed" } },
  nameTextStyle: { color: CHART_COLORS.muted, fontSize: 11 },
} as const;

export const chartGridBase = {
  left: 8,
  right: 16,
  top: 36,
  bottom: 8,
  containLabel: true,
} as const;

export const chartTooltipBase = {
  trigger: "axis",
  backgroundColor: CHART_COLORS.surface,
  borderColor: CHART_COLORS.border,
  borderWidth: 1,
  padding: [8, 12],
  textStyle: { color: CHART_COLORS.ink, fontSize: 12 },
  extraCssText:
    "border-radius:8px;box-shadow:0 4px 12px rgba(15,23,42,0.08);font-variant-numeric:tabular-nums;",
  axisPointer: { type: "line", lineStyle: { color: CHART_COLORS.pointer, type: "dashed" } },
} as const;

export const chartLegendBase = {
  top: 0,
  right: 0,
  icon: "roundRect",
  itemWidth: 10,
  itemHeight: 10,
  textStyle: { color: CHART_COLORS.muted, fontSize: 12 },
} as const;

/** `#1e3a5f` + 0.4 → `rgba(30,58,95,0.4)` — transparency instead of gradients. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Money axis label: `¥1,680`, switching to `1.2万` above ten thousand. */
export function formatAxisPrice(value: number): string {
  if (Math.abs(value) >= 10000) {
    const wan = value / 10000;
    return `${Number.isInteger(wan) ? wan : wan.toFixed(1)}万`;
  }
  return formatPrice(value);
}

/**
 * Retention / rate values may arrive as a ratio (0.62) or as percentage points
 * (62). Realistic retention is never below 1.5 %, so anything ≤ 1.5 is a ratio.
 */
export function toPercentPoints(value: number): number {
  return Math.abs(value) <= 1.5 ? value * 100 : value;
}

export function formatPercent(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

/** One tooltip row: coloured dot, label, right-aligned tabular value. */
export function tooltipRow(color: string, label: string, value: string): string {
  return `<div style="display:flex;align-items:center;gap:8px;min-width:168px;line-height:20px">
<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color}"></span>
<span style="color:#475569">${label}</span>
<span style="margin-left:auto;font-weight:600;color:#0f172a">${value}</span></div>`;
}

export function tooltipTitle(text: string): string {
  return `<div style="font-weight:600;color:#0f172a;margin-bottom:4px">${text}</div>`;
}

export function tooltipFootnote(text: string): string {
  return `<div style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;color:#475569;font-size:11px">${text}</div>`;
}

/* -------------------------------------------------------------------------- */
/*                         Brand price distribution                           */
/* -------------------------------------------------------------------------- */

export interface BrandPriceBoxplotChartProps {
  items: BrandBoxplotItemDto[];
  height?: number;
}

/**
 * Brand price boxplot: surface-filled boxes with a brand outline, danger-coloured
 * outliers, and brands with n < 3 called out under the chart instead of drawn.
 */
export function BrandPriceBoxplotChart({ items, height = 300 }: BrandPriceBoxplotChartProps) {
  const drawable = useMemo(
    () =>
      items
        .filter((item) => !item.insufficient && item.stats !== null)
        .sort((a, b) => (b.medianPrice ?? b.stats![2]) - (a.medianPrice ?? a.stats![2])),
    [items],
  );
  const insufficient = useMemo(() => items.filter((item) => item.insufficient || !item.stats), [items]);

  const option = useMemo<EChartsCoreOption>(() => {
    const categories = drawable.map((item) => item.brand);
    const outliers = drawable.flatMap((item, index) =>
      item.outliers.map((value) => [index, value] as [number, number]),
    );

    return {
      grid: { ...chartGridBase, top: 32 },
      legend: {
        ...chartLegendBase,
        data: [
          { name: "价格分布", icon: "roundRect" },
          { name: "离群挂牌价", icon: "circle" },
        ],
      },
      tooltip: {
        ...chartTooltipBase,
        trigger: "item",
        formatter: (params: { seriesType: string; dataIndex: number; value: number[] }) => {
          if (params.seriesType === "scatter") {
            const brand = categories[params.value[0]] ?? "";
            return (
              tooltipTitle(`${brand} · 离群价格`) +
              tooltipRow(CHART_COLORS.danger, "成交 / 挂牌价", formatPrice(params.value[1]))
            );
          }
          const item = drawable[params.dataIndex];
          if (!item?.stats) return "";
          const [min, q1, median, q3, max] = item.stats;
          return (
            tooltipTitle(item.brand) +
            tooltipRow(CHART_COLORS.muted, "最高", formatPrice(max)) +
            tooltipRow(CHART_COLORS.brand, "上四分位 Q3", formatPrice(q3)) +
            tooltipRow(CHART_COLORS.brand, "中位价", formatPrice(median)) +
            tooltipRow(CHART_COLORS.brand, "下四分位 Q1", formatPrice(q1)) +
            tooltipRow(CHART_COLORS.muted, "最低", formatPrice(min)) +
            (item.avgPrice !== null
              ? tooltipRow(CHART_COLORS.muted, "均价", formatPrice(item.avgPrice))
              : "") +
            tooltipFootnote(`样本量 n=${item.sampleSize}`)
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "category",
        data: categories,
        splitLine: { show: false },
        axisLabel: {
          ...chartAxisBase.axisLabel,
          interval: 0,
          formatter: (value: string, index: number) =>
            `${value}\n{n|n=${drawable[index]?.sampleSize ?? 0}}`,
          rich: { n: { color: CHART_COLORS.muted, fontSize: 10, lineHeight: 16 } },
        },
      },
      yAxis: {
        ...chartAxisBase,
        type: "value",
        scale: true,
        axisLabel: { ...chartAxisBase.axisLabel, formatter: formatAxisPrice },
      },
      series: [
        {
          name: "价格分布",
          type: "boxplot",
          data: drawable.map((item) => item.stats),
          boxWidth: [12, 36],
          itemStyle: {
            color: CHART_COLORS.surface,
            borderColor: CHART_COLORS.brand,
            borderWidth: 1.5,
          },
          emphasis: {
            itemStyle: {
              color: withAlpha(CHART_COLORS.brand, 0.08),
              borderColor: CHART_COLORS.brand,
              borderWidth: 2,
            },
          },
        },
        {
          name: "离群挂牌价",
          type: "scatter",
          data: outliers,
          symbolSize: 7,
          itemStyle: { color: withAlpha(CHART_COLORS.danger, 0.85) },
        },
      ],
    };
  }, [drawable]);

  if (drawable.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={BarChart3}
        title="品牌样本暂不足"
        description="每个品牌至少需要 3 笔成交或在售样本才会绘制价格分布。"
      />
    );
  }

  const ariaSummary = drawable
    .slice(0, 3)
    .map((item) => `${item.brand}中位价${formatPrice(item.medianPrice ?? item.stats![2])}`)
    .join("，");

  return (
    <div className="flex flex-col gap-3">
      <EChartBox
        option={option}
        height={height}
        ariaLabel={`主流品牌价格分布箱线图，按中位价从高到低排列：${ariaSummary}`}
      />
      {insufficient.length > 0 ? (
        <p className="text-xs leading-relaxed text-muted">
          <span className="font-medium text-ink">样本不足（n&lt;3），未绘制：</span>
          {insufficient.map((item, index) => (
            <span key={item.brand} className="tabular-nums">
              {index > 0 ? "、" : null}
              {item.brand} n={item.sampleSize}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        Campus supply vs. demand                            */
/* -------------------------------------------------------------------------- */

export interface CampusSupplyDemandChartProps {
  items: CampusSupplyDemandItemDto[];
  height?: number;
}

/** Grouped bars per XJTLU zone: supply (brand) vs. reservation+favourite demand (accent). */
export function CampusSupplyDemandChart({ items, height = 300 }: CampusSupplyDemandChartProps) {
  const option = useMemo<EChartsCoreOption>(
    () => ({
      grid: chartGridBase,
      legend: { ...chartLegendBase, data: ["在售供给", "需求（预约 + 收藏）"] },
      tooltip: {
        ...chartTooltipBase,
        axisPointer: { type: "shadow", shadowStyle: { color: withAlpha(CHART_COLORS.border, 0.5) } },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const item = items[params[0]?.dataIndex ?? -1];
          if (!item) return "";
          const ratio =
            item.activeSupply > 0 ? (item.totalDemand / item.activeSupply).toFixed(1) : "—";
          return (
            tooltipTitle(item.label) +
            tooltipRow(CHART_COLORS.brand, "在售供给", `${item.activeSupply} 辆`) +
            tooltipRow(CHART_COLORS.accent, "预约需求", `${item.reservationDemand} 次`) +
            tooltipRow(withAlpha(CHART_COLORS.accent, 0.5), "收藏需求", `${item.favoriteDemand} 次`) +
            tooltipRow(CHART_COLORS.muted, "累计成交", `${item.completedDeals} 笔`) +
            tooltipFootnote(`需求 / 供给 = ${ratio}`)
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "category",
        data: items.map((item) => item.label),
        splitLine: { show: false },
        axisLabel: { ...chartAxisBase.axisLabel, interval: 0, width: 72, overflow: "break" },
      },
      yAxis: {
        ...chartAxisBase,
        type: "value",
        minInterval: 1,
      },
      series: [
        {
          name: "在售供给",
          type: "bar",
          barMaxWidth: 24,
          barGap: "20%",
          data: items.map((item) => item.activeSupply),
          itemStyle: { color: CHART_COLORS.brand, borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "需求（预约 + 收藏）",
          type: "bar",
          barMaxWidth: 24,
          data: items.map((item) => item.totalDemand),
          itemStyle: { color: CHART_COLORS.accent, borderRadius: [3, 3, 0, 0] },
        },
      ],
    }),
    [items],
  );

  const hasData = items.some((item) => item.activeSupply > 0 || item.totalDemand > 0);
  if (!hasData) {
    return (
      <EmptyState
        size="compact"
        icon={Building2}
        title="暂无校区供需数据"
        description="有车辆上架或产生预约、收藏后即可看到五区热度对比。"
      />
    );
  }

  const hottest = [...items].sort(
    (a, b) => b.totalDemand / Math.max(b.activeSupply, 1) - a.totalDemand / Math.max(a.activeSupply, 1),
  )[0];

  return (
    <EChartBox
      option={option}
      height={height}
      ariaLabel={`西浦五区供需对比分组柱状图${hottest ? `，需求供给比最高的是${hottest.label}` : ""}`}
    />
  );
}
