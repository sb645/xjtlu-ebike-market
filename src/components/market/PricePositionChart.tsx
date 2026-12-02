"use client";

import type { EChartsCoreOption } from "echarts/core";
import { ChartNoAxesColumn } from "lucide-react";
import { useMemo } from "react";
import {
  CHART_COLORS,
  chartAxisBase,
  chartTooltipBase,
  formatAxisPrice,
  tooltipFootnote,
  tooltipRow,
  tooltipTitle,
  withAlpha,
} from "@/components/analytics/PublicInsightsCharts";
import { EChartBox } from "@/components/charts/EChartBox";
import { EmptyState } from "@/components/ui";
import { cn, formatPrice } from "@/lib/utils";
import type { PriceReferenceDto } from "@/types/market";
import { PRICE_TIER_LABELS } from "./VehicleCard";

export interface PricePositionChartProps {
  reference: PriceReferenceDto;
  askingPrice: number;
}

/** Deterministic vertical jitter so peer dots don't stack into one blob. */
function jitter(index: number): number {
  return -0.62 + (((index * 37) % 11) - 5) * 0.035;
}

/**
 * Horizontal range strip: min–max whisker, Q1–Q3 band, median tick, real peer
 * prices as faint dots, and this listing's price as a coloured marker.
 */
interface FiveNumber {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

function toFiveNumber(reference: PriceReferenceDto): FiveNumber | null {
  const { minPrice, q1Price, medianPrice, q3Price, maxPrice, sampleSize } = reference;
  if (
    sampleSize < 3 ||
    minPrice === null ||
    q1Price === null ||
    medianPrice === null ||
    q3Price === null ||
    maxPrice === null
  ) {
    return null;
  }
  return { min: minPrice, q1: q1Price, median: medianPrice, q3: q3Price, max: maxPrice };
}

export function PricePositionChart({ reference, askingPrice }: PricePositionChartProps) {
  const { sampleSize, peerPrices, tier } = reference;
  const stats = useMemo(() => toFiveNumber(reference), [reference]);

  const markerColor =
    reference.label === "ABOVE_MARKET" ? CHART_COLORS.danger : CHART_COLORS.accent;

  const option = useMemo<EChartsCoreOption | null>(() => {
    if (!stats) return null;
    const lo = Math.min(stats.min, askingPrice);
    const hi = Math.max(stats.max, askingPrice);
    const pad = Math.max((hi - lo) * 0.08, 50);

    return {
      grid: { left: 8, right: 24, top: 40, bottom: 8, containLabel: true },
      tooltip: {
        ...chartTooltipBase,
        trigger: "item",
        formatter: (params: { seriesName: string; value: [number, number] }) => {
          if (params.seriesName === "本车挂牌价") {
            return (
              tooltipTitle("本车挂牌价") +
              tooltipRow(markerColor, "挂牌价", formatPrice(askingPrice)) +
              tooltipRow(CHART_COLORS.brand, "参考中位价", formatPrice(stats.median)) +
              tooltipFootnote(`${PRICE_TIER_LABELS[tier]} · n=${sampleSize}`)
            );
          }
          if (params.seriesName === "参考车辆") {
            return tooltipRow(withAlpha(CHART_COLORS.muted, 0.6), "同类参考价", formatPrice(params.value[0]));
          }
          return (
            tooltipTitle("同类参考区间") +
            tooltipRow(CHART_COLORS.muted, "最高", formatPrice(stats.max)) +
            tooltipRow(CHART_COLORS.brand, "Q3", formatPrice(stats.q3)) +
            tooltipRow(CHART_COLORS.brand, "中位价", formatPrice(stats.median)) +
            tooltipRow(CHART_COLORS.brand, "Q1", formatPrice(stats.q1)) +
            tooltipRow(CHART_COLORS.muted, "最低", formatPrice(stats.min)) +
            tooltipFootnote(`样本量 n=${sampleSize}`)
          );
        },
      },
      xAxis: {
        ...chartAxisBase,
        type: "value",
        min: Math.max(0, Math.floor((lo - pad) / 50) * 50),
        max: Math.ceil((hi + pad) / 50) * 50,
        splitNumber: 5,
        axisLabel: { ...chartAxisBase.axisLabel, formatter: formatAxisPrice },
      },
      yAxis: { type: "value", min: -1, max: 1, show: false },
      series: [
        {
          name: "区间",
          type: "line",
          data: [
            [stats.min, 0],
            [stats.max, 0],
          ],
          symbol: "rect",
          symbolSize: [2, 14],
          lineStyle: { color: withAlpha(CHART_COLORS.muted, 0.55), width: 2 },
          itemStyle: { color: withAlpha(CHART_COLORS.muted, 0.7) },
          z: 1,
        },
        {
          name: "四分位区间",
          type: "line",
          data: [
            [stats.q1, 0],
            [stats.q3, 0],
          ],
          symbol: "none",
          lineStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: withAlpha(CHART_COLORS.violet, 0.2) },
                { offset: 1, color: withAlpha(CHART_COLORS.orchid, 0.24) },
              ],
            },
            width: 22,
            cap: "round",
          },
          z: 2,
        },
        {
          name: "中位价",
          type: "scatter",
          data: [[stats.median, 0]],
          symbol: "rect",
          symbolSize: [3, 26],
          itemStyle: { color: CHART_COLORS.brand },
          z: 3,
        },
        {
          name: "参考车辆",
          type: "scatter",
          data: peerPrices.map((price, i) => [price, jitter(i)]),
          symbolSize: 6,
          itemStyle: { color: withAlpha(CHART_COLORS.muted, 0.35) },
          z: 2,
        },
        {
          name: "本车挂牌价",
          type: "scatter",
          data: [[askingPrice, 0]],
          symbol: "circle",
          symbolSize: 14,
          itemStyle: {
            color: markerColor,
            borderColor: CHART_COLORS.surface,
            borderWidth: 2.5,
            shadowBlur: 12,
            shadowColor: withAlpha(markerColor, 0.45),
          },
          label: {
            show: true,
            position: "top",
            distance: 10,
            formatter: `本车 ${formatPrice(askingPrice)}`,
            color: markerColor,
            fontSize: 12,
            fontWeight: 600,
          },
          markLine: {
            silent: true,
            symbol: "none",
            label: { show: false },
            lineStyle: { color: withAlpha(markerColor, 0.5), type: "dashed", width: 1 },
            data: [{ xAxis: askingPrice }],
          },
          z: 5,
        },
      ],
    };
  }, [stats, askingPrice, peerPrices, markerColor, tier, sampleSize]);

  if (!stats || !option) {
    return (
      <EmptyState
        size="compact"
        icon={ChartNoAxesColumn}
        title="参考样本不足"
        description={
          <>
            同类车辆样本仅 <span className="tabular-nums">n={sampleSize}</span>（需 ≥ 3），
            暂不绘制价格区间。可参考「校园行情」中的品牌价格分布。
          </>
        }
      />
    );
  }

  const stops: Array<{ label: string; value: number; strong?: boolean }> = [
    { label: "最低", value: stats.min },
    { label: "Q1", value: stats.q1 },
    { label: "中位价", value: stats.median, strong: true },
    { label: "Q3", value: stats.q3 },
    { label: "最高", value: stats.max },
  ];
  const position =
    askingPrice <= stats.q1
      ? "低于 75% 的同类车辆"
      : askingPrice >= stats.q3
        ? "高于 75% 的同类车辆"
        : "位于同类车辆中间 50% 区间";

  return (
    <div className="flex flex-col gap-4">
      <EChartBox
        option={option}
        height={160}
        ariaLabel={`价格位置图：本车挂牌价 ${formatPrice(askingPrice)}，同类参考中位价 ${formatPrice(stats.median)}，${position}，样本量 ${sampleSize}`}
      />
      <dl className="grid grid-cols-5 divide-x divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-canvas/60">
        {stops.map((stop) => (
          <div
            key={stop.label}
            className={cn(
              "flex flex-col items-center gap-0.5 px-1 py-2.5",
              stop.strong && "bg-gradient-to-b from-iris/[0.08] to-orchid/[0.06]",
            )}
          >
            <dt className="text-[11px] text-muted">{stop.label}</dt>
            <dd
              className={cn(
                "text-xs tabular-nums sm:text-sm",
                stop.strong ? "font-semibold text-iris" : "text-ink",
              )}
            >
              {formatPrice(stop.value)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs leading-relaxed text-muted">
        本车挂牌价{" "}
        <span className="font-medium tabular-nums" style={{ color: markerColor }}>
          {formatPrice(askingPrice)}
        </span>
        ，{position}。参考口径：{PRICE_TIER_LABELS[tier]}，
        <span className="tabular-nums">n={sampleSize}</span>；样本不足时自动放宽至更大范围。
      </p>
    </div>
  );
}
