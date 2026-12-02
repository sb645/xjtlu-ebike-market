"use client";

import { GaugeChart } from "echarts/charts";
import * as echarts from "echarts/core";
import type { EChartsCoreOption } from "echarts/core";
import { ChartNoAxesColumn, Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useMemo } from "react";
import {
  chartTooltipBase,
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

// The shared EChartBox registers line/bar/scatter/boxplot/funnel only; the
// price dial is a gauge, registered once here (echarts/core is a singleton).
echarts.use([GaugeChart]);

export interface PricePositionChartProps {
  reference: PriceReferenceDto;
  askingPrice: number;
}

export interface FiveNumber {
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
  return {
    min: minPrice,
    q1: q1Price,
    median: medianPrice,
    q3: q3Price,
    max: maxPrice,
  };
}

/* -------------------------------------------------------------------------- */
/*                              Plain verdict                                 */
/* -------------------------------------------------------------------------- */

export type VerdictTone = "deal" | "fair" | "high";

/** ±3% counts as "基本持平"; −8% / +12% match `src/lib/analytics/metrics.ts`. */
const FAIR_BAND_PCT = 3;
const DEAL_THRESHOLD_PCT = -8;
const HIGH_THRESHOLD_PCT = 12;

interface Verdict {
  tone: VerdictTone;
  /** Full one-sentence banner copy. */
  text: string;
  /** Short pill shown inside the dial. */
  short: string;
  icon: LucideIcon;
}

/** Dial zone colours — 划算区 jade → 主流区间 iris → 偏高区 coral. */
const ZONE = {
  deal: "#14b8a6",
  fair: "#7c3aed",
  high: "#f97362",
} as const;

const TONE_STYLES: Record<
  VerdictTone,
  { banner: string; icon: string; accent: string; ink: string }
> = {
  deal: {
    banner:
      "border-accent/25 bg-gradient-to-r from-accent/[0.1] via-emerald-500/[0.05] to-transparent text-accent-strong",
    icon: "bg-gradient-to-br from-accent to-emerald-500 text-white shadow-[0_6px_14px_-6px_rgba(13,148,136,0.8)]",
    accent: "#0d9488",
    ink: "#0f766e",
  },
  fair: {
    banner:
      "border-iris/20 bg-gradient-to-r from-iris/[0.08] via-orchid/[0.05] to-transparent text-iris",
    icon: "bg-gradient-to-br from-iris to-orchid text-white shadow-[0_6px_14px_-6px_rgba(109,40,217,0.8)]",
    accent: "#6d28d9",
    ink: "#6d28d9",
  },
  high: {
    banner:
      "border-amber-500/30 bg-gradient-to-r from-amber-500/[0.1] via-rose-500/[0.05] to-transparent text-warning",
    icon: "bg-gradient-to-br from-amber-500 to-rose-500 text-white shadow-[0_6px_14px_-6px_rgba(217,119,6,0.8)]",
    accent: "#e8590c",
    ink: "#b45309",
  },
};

function toVerdict(askingPrice: number, median: number): Verdict {
  const diff = askingPrice - median;
  const diffPct = median > 0 ? Math.round((diff / median) * 100) : 0;
  const diffAbs = formatPrice(Math.abs(diff));
  const absPct = Math.max(1, Math.abs(diffPct));
  if (diffPct <= DEAL_THRESHOLD_PCT) {
    return {
      tone: "deal",
      text: `比同类参考价低 ${diffAbs}（省 ${absPct}%）· 性价比高`,
      short: `比参考价低 ${diffAbs}`,
      icon: TrendingDown,
    };
  }
  if (diffPct >= HIGH_THRESHOLD_PCT) {
    return {
      tone: "high",
      text: `比同类参考价高 ${diffAbs}（高 ${absPct}%）· 可结合车况议价`,
      short: `比参考价高 ${diffAbs}`,
      icon: TrendingUp,
    };
  }
  if (Math.abs(diffPct) < FAIR_BAND_PCT) {
    return {
      tone: "fair",
      text: "与同类参考价基本持平 · 定价合理",
      short: "与参考价基本持平",
      icon: Minus,
    };
  }
  if (diff < 0) {
    return {
      tone: "fair",
      text: `略低于同类参考价 ${diffAbs} · 定价合理`,
      short: `略低于参考价 ${diffAbs}`,
      icon: Minus,
    };
  }
  return {
    tone: "fair",
    text: `略高于同类参考价 ${diffAbs} · 仍在合理区间`,
    short: `略高于参考价 ${diffAbs}`,
    icon: Minus,
  };
}

/* -------------------------------------------------------------------------- */
/*                                Price dial                                  */
/* -------------------------------------------------------------------------- */

/** Dial geometry (px). Sized to stay unclipped in a ~300px-wide sidebar card. */
const DIAL = {
  height: 246,
  radius: 98,
  centerY: 140,
  band: 14,
  startAngle: 210,
  endAngle: -30,
} as const;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Screen offset [x, y] from the dial centre for an angle (deg) and radius. */
function polar(angle: number, r: number): [number, number] {
  return [Math.round(Math.cos(toRad(angle)) * r), Math.round(-Math.sin(toRad(angle)) * r)];
}

/**
 * Builds the "价格表盘": a 240° speedometer whose arc is split into 划算区 /
 * 主流区间 / 偏高区 (min-side, Q1–Q3, max-side), a navy benchmark notch at the
 * peer reference price, and a tapered needle + glowing knob for this bike.
 * Extreme asking prices are pinned to the dial edge (the centre readout still
 * shows the real price) so the zones never collapse into a sliver.
 */
export function buildPriceDialOption(
  stats: FiveNumber,
  askingPrice: number,
  tone: VerdictTone,
  short: string,
): EChartsCoreOption {
  const style = TONE_STYLES[tone];
  const span = Math.max(stats.max - stats.min, stats.median * 0.2, 200);
  const pad = Math.max(span * 0.14, 60);
  const lo = Math.max(
    0,
    Math.floor((Math.max(Math.min(stats.min, askingPrice), stats.min - span * 0.6) - pad) / 50) *
      50,
  );
  const hi =
    Math.ceil((Math.min(Math.max(stats.max, askingPrice), stats.max + span * 0.6) + pad) / 50) * 50;
  const clamp = (v: number) => Math.min(Math.max(v, lo), hi);
  const frac = (v: number) => (clamp(v) - lo) / (hi - lo);
  const angleOf = (v: number) => DIAL.startAngle - frac(v) * (DIAL.startAngle - DIAL.endAngle);

  const { radius: R, band } = DIAL;
  const base = {
    type: "gauge" as const,
    min: lo,
    max: hi,
    startAngle: DIAL.startAngle,
    endAngle: DIAL.endAngle,
    center: ["50%", DIAL.centerY],
    radius: R,
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { show: false },
    pointer: { show: false },
    anchor: { show: false },
    title: { show: false },
    detail: { show: false },
  };

  const medianLabelAt = polar(angleOf(stats.median), R + 22);
  const [startX, startY] = polar(DIAL.startAngle, R - 4);
  const [endX, endY] = polar(DIAL.endAngle, R - 4);

  return {
    tooltip: {
      ...chartTooltipBase,
      trigger: "item",
      confine: true,
      formatter: () =>
        tooltipTitle("同类车价格位置") +
        tooltipRow(style.accent, "本车挂牌价", formatPrice(askingPrice)) +
        tooltipRow("#010544", "同类参考价", formatPrice(stats.median)) +
        tooltipRow(
          ZONE.fair,
          "主流价格区间",
          `${formatPrice(stats.q1)} ~ ${formatPrice(stats.q3)}`,
        ) +
        tooltipRow(
          withAlpha("#4e5370", 0.6),
          "市场最低 / 最高",
          `${formatPrice(stats.min)} / ${formatPrice(stats.max)}`,
        ) +
        tooltipFootnote(short),
    },
    series: [
      // 1 · Zone arc: 划算区 → 主流区间 → 偏高区.
      {
        ...base,
        name: "价格分区",
        silent: true,
        z: 2,
        axisLine: {
          show: true,
          roundCap: true,
          lineStyle: {
            width: band,
            color: [
              [frac(stats.q1), ZONE.deal],
              [frac(stats.q3), ZONE.fair],
              [1, ZONE.high],
            ],
            shadowBlur: 12,
            shadowColor: "rgba(109,40,217,0.22)",
          },
        },
        data: [{ value: askingPrice }],
      },
      // 2 · Inner precision scale ring.
      {
        ...base,
        name: "刻度",
        silent: true,
        z: 1,
        radius: R - band - 9,
        splitNumber: 6,
        axisLine: {
          show: true,
          lineStyle: { width: 1.5, color: [[1, "rgba(162,159,192,0.45)"]] },
        },
        axisTick: {
          show: true,
          splitNumber: 4,
          distance: 3,
          length: 3,
          lineStyle: { color: "rgba(162,159,192,0.55)", width: 1 },
        },
        splitLine: {
          show: true,
          distance: 3,
          length: 7,
          lineStyle: { color: "rgba(78,83,112,0.4)", width: 1.25 },
        },
        data: [{ value: askingPrice }],
      },
      // 3 · Reference-price notch + "参考价" callout outside the arc.
      {
        ...base,
        name: "同类参考价",
        z: 4,
        pointer: {
          show: true,
          icon: "rect",
          width: 3,
          length: band + 10,
          offsetCenter: [0, -(R - band - 5)],
          itemStyle: {
            color: "#010544",
            borderColor: "#ffffff",
            borderWidth: 1.5,
          },
        },
        title: {
          show: true,
          offsetCenter: medianLabelAt,
          color: "#010544",
          fontSize: 11,
          lineHeight: 14,
          fontWeight: 600,
        },
        data: [
          {
            value: clamp(stats.median),
            name: `参考价\n${formatPrice(stats.median)}`,
          },
        ],
      },
      // 4 · Needle + centre readout ("本车挂牌价 / ¥x,xxx").
      {
        ...base,
        name: "本车挂牌价",
        z: 6,
        animationDuration: 1500,
        animationEasing: "quarticOut",
        pointer: {
          show: true,
          icon: "path://M6,0 L12,100 L0,100 Z",
          width: 7,
          length: Math.round(R * 0.25),
          offsetCenter: [0, -Math.round(R * 0.6)],
          itemStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: style.accent },
                { offset: 1, color: withAlpha(style.accent, 0.15) },
              ],
            },
          },
        },
        title: {
          show: true,
          offsetCenter: [0, -26],
          color: "#4e5370",
          fontSize: 12,
          fontWeight: 500,
        },
        detail: {
          show: true,
          valueAnimation: false,
          offsetCenter: [0, 6],
          formatter: () => formatPrice(askingPrice),
          color: style.ink,
          fontSize: 28,
          fontWeight: 700,
        },
        data: [{ value: clamp(askingPrice), name: "本车挂牌价" }],
      },
      // 5 · Glowing knob riding the arc + verdict pill + 更便宜 / 更贵 ends.
      {
        ...base,
        name: "本车位置",
        z: 8,
        animationDuration: 1500,
        animationEasing: "quarticOut",
        pointer: {
          show: true,
          icon: "circle",
          width: 18,
          length: 18,
          offsetCenter: [0, -(R - band / 2 - 9)],
          itemStyle: {
            color: "#ffffff",
            borderColor: style.accent,
            borderWidth: 4.5,
            shadowBlur: 16,
            shadowColor: withAlpha(style.accent, 0.65),
          },
        },
        detail: {
          show: true,
          valueAnimation: false,
          offsetCenter: [0, 44],
          formatter: () => short,
          color: style.ink,
          backgroundColor: withAlpha(style.accent, 0.1),
          borderColor: withAlpha(style.accent, 0.28),
          borderWidth: 1,
          borderRadius: 999,
          padding: [4, 10],
          fontSize: 11,
          fontWeight: 600,
        },
        data: [{ value: clamp(askingPrice) }],
      },
      {
        ...base,
        name: "更便宜",
        silent: true,
        title: {
          show: true,
          offsetCenter: [startX, startY + 22],
          color: "#0f766e",
          fontSize: 11,
          fontWeight: 600,
        },
        data: [{ value: lo, name: "← 更便宜" }],
      },
      {
        ...base,
        name: "更贵",
        silent: true,
        title: {
          show: true,
          offsetCenter: [endX, endY + 22],
          color: "#c2410c",
          fontSize: 11,
          fontWeight: 600,
        },
        data: [{ value: hi, name: "更贵 →" }],
      },
    ],
  };
}

/* -------------------------------------------------------------------------- */
/*                                 Component                                  */
/* -------------------------------------------------------------------------- */

const LEGEND: Array<{ label: string; color: string }> = [
  { label: "划算区", color: ZONE.deal },
  { label: "主流区间", color: ZONE.fair },
  { label: "偏高区", color: ZONE.high },
];

/**
 * "同类车价格位置": a one-sentence verdict, a speedometer-style price dial
 * (where does this bike land: 划算 / 主流 / 偏高, vs. the reference notch) and
 * three plain summary tiles. Zero quartile jargon — readable in two seconds.
 * Side-by-side above a ~672px container, stacked in the seller sidebar.
 */
export function PricePositionChart({ reference, askingPrice }: PricePositionChartProps) {
  const { sampleSize, tier } = reference;
  const stats = useMemo(() => toFiveNumber(reference), [reference]);
  const verdict = useMemo(
    () => (stats ? toVerdict(askingPrice, stats.median) : null),
    [stats, askingPrice],
  );
  const option = useMemo(
    () =>
      stats && verdict
        ? buildPriceDialOption(stats, askingPrice, verdict.tone, verdict.short)
        : null,
    [stats, verdict, askingPrice],
  );

  if (!stats || !option || !verdict) {
    return (
      <EmptyState
        size="compact"
        icon={ChartNoAxesColumn}
        title="参考样本不足"
        description={
          <>
            同类车辆样本仅 <span className="tabular-nums">n={sampleSize}</span>
            （需 ≥ 3）， 暂不绘制价格表盘。可参考「校园行情」中的品牌价格分布。
          </>
        }
      />
    );
  }

  const tone = TONE_STYLES[verdict.tone];
  const VerdictIcon = verdict.icon;
  const mainstream = `${formatPrice(stats.q1)} ~ ${formatPrice(stats.q3)}`;
  const position =
    askingPrice < stats.q1
      ? "明显低于主流价位"
      : askingPrice > stats.q3
        ? "高于多数同类车"
        : `处于近期同类车主流区间（${mainstream}）`;

  const tiles: Array<{
    label: string;
    value: string;
    hint: string;
    color: string;
    strong?: boolean;
  }> = [
    {
      label: "市场最低",
      value: formatPrice(stats.min),
      hint: "最便宜的同类车",
      color: ZONE.deal,
    },
    {
      label: "主流价格区间",
      value: mainstream,
      hint: "大多数同类车的价位",
      color: ZONE.fair,
      strong: true,
    },
    {
      label: "市场最高",
      value: formatPrice(stats.max),
      hint: "最贵的同类车",
      color: ZONE.high,
    },
  ];

  return (
    <div className="@container flex flex-col gap-4">
      <p
        className={cn(
          "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm leading-snug font-semibold",
          tone.banner,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex size-6 shrink-0 items-center justify-center rounded-full",
            tone.icon,
          )}
        >
          <VerdictIcon className="size-3.5" strokeWidth={2.5} />
        </span>
        <span className="min-w-0 tabular-nums">{verdict.text}</span>
      </p>

      <div className="grid items-center gap-4 @2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] @2xl:gap-6">
        <div className="relative min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(124,58,237,0.07),transparent_60%),radial-gradient(80%_60%_at_50%_100%,rgba(206,87,193,0.05),transparent_70%)] pb-2.5">
          <EChartBox
            option={option}
            height={DIAL.height}
            ariaLabel={`价格位置图：本车挂牌价 ${formatPrice(askingPrice)}，同类参考中位价 ${formatPrice(stats.median)}，主流价格区间 ${mainstream}，市场最低 ${formatPrice(stats.min)}，市场最高 ${formatPrice(stats.max)}，${verdict.text}，样本量 ${sampleSize}`}
          />
          <ul
            aria-hidden="true"
            className="-mt-1 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 px-3 text-[11px] text-muted"
          >
            {LEGEND.map((item) => (
              <li key={item.label} className="inline-flex items-center gap-1.5">
                <span
                  className="h-1.5 w-3.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <span className="h-3 w-[3px] rounded-full bg-brand" />
              参考价
            </li>
          </ul>
        </div>

        <dl className="grid grid-cols-[1fr_1.6fr_1fr] divide-x divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-canvas/60 @2xl:grid-cols-1 @2xl:divide-x-0 @2xl:divide-y">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 px-1.5 py-2.5 text-center",
                "@2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:gap-3 @2xl:px-4 @2xl:py-3.5 @2xl:text-left",
                tile.strong &&
                  "bg-gradient-to-b from-iris/[0.08] to-orchid/[0.06] @2xl:bg-gradient-to-r",
              )}
            >
              <dt className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted @2xl:text-xs">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full @2xl:size-2"
                  style={{ backgroundColor: tile.color }}
                />
                <span className="flex flex-col">
                  {tile.label}
                  <span className="hidden text-[11px] text-muted/80 @2xl:inline">{tile.hint}</span>
                </span>
              </dt>
              <dd
                className={cn(
                  "text-xs tabular-nums sm:text-sm @2xl:text-base",
                  tile.strong ? "font-semibold text-iris" : "font-medium text-ink",
                )}
              >
                {tile.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        本车挂牌价{" "}
        <span className="font-semibold tabular-nums" style={{ color: tone.ink }}>
          {formatPrice(askingPrice)}
        </span>
        ，{position}。参考口径：{PRICE_TIER_LABELS[tier]}，
        <span className="tabular-nums">n={sampleSize}</span>
        ；样本不足时自动放宽至更大范围。
      </p>
    </div>
  );
}
