"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import {
  BarChart,
  BoxplotChart,
  FunnelChart,
  LineChart,
  ScatterChart,
} from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkPointComponent,
  TitleComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";
import { cn } from "@/lib/utils";

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  BoxplotChart,
  FunnelChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  MarkLineComponent,
  MarkPointComponent,
  CanvasRenderer,
]);

/**
 * Official XJTLU series order: Midnight Navy → Campus Jade → Orchid Magenta →
 * Royal Violet → Amber → Danger → Cool Slate (see docs/ui-design-spec.md §6).
 */
export const CHART_PALETTE = [
  "#010544",
  "#0d9488",
  "#ce57c1",
  "#7c3aed",
  "#d97706",
  "#be123c",
  "#4e5370",
] as const;

export interface EChartBoxProps {
  option: EChartsCoreOption;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Tree-shaken client-side ECharts container synced with project design tokens.
 * Automatically resizes via ResizeObserver and disposes safely on unmount.
 */
export function EChartBox({
  option,
  height = 300,
  className,
  ariaLabel = "数据分析图表",
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    instanceRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = instanceRef.current;
    if (!chart) return;

    chart.setOption(
      {
        color: [...CHART_PALETTE],
        animationDuration: 900,
        animationEasing: "cubicOut",
        animationDurationUpdate: 600,
        animationEasingUpdate: "cubicOut",
        textStyle: {
          color: "#090d2e",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", sans-serif',
        },
        ...option,
      },
      { notMerge: true },
    );
  }, [option]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height: `${height}px` }}
      className={cn("w-full min-w-0", className)}
    />
  );
}
