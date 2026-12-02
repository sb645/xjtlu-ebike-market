import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "./card";

export interface SkeletonProps extends ComponentProps<"div"> {
  /** `dark` for placeholders that sit on the Midnight showcase surface. */
  tone?: "light" | "dark";
}

/**
 * Shimmering placeholder block. The sweep is a clipped pseudo-element, so it
 * never contributes to horizontal overflow; it stops under reduced motion.
 */
export function Skeleton({ className, tone = "light", ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(
        "relative isolate overflow-hidden rounded-md",
        "before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer before:content-['']",
        "motion-reduce:before:hidden",
        tone === "dark"
          ? "bg-white/10 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent"
          : "bg-[#ebe9f4] before:bg-gradient-to-r before:from-transparent before:via-white/80 before:to-transparent",
        className,
      )}
      {...props}
    />
  );
}

/** Mirrors the market-hall vehicle card (4:3 image, title, price row, tags). */
export function VehicleCardSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)} role="status" aria-label="车辆信息加载中">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <CardContent className="flex flex-col gap-3 pt-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
        <div className="flex items-end justify-between">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-12 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="border-t border-border/70 pt-3">
          <Skeleton className="h-3 w-2/3" />
        </div>
      </CardContent>
    </Card>
  );
}

/** Mirrors a dashboard KPI tile (label, big tabular number, delta). */
export function KpiCardSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("gap-3 p-5", className)} role="status" aria-label="指标加载中">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="size-7 rounded-lg" />
      </div>
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-3 w-24" />
    </Card>
  );
}
