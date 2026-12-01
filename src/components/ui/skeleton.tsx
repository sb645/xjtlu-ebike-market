import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "./card";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-border/70 motion-reduce:animate-none", className)}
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
        <Skeleton className="h-4 w-3/4" />
        <div className="flex items-end justify-between">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-14" />
        </div>
      </CardContent>
    </Card>
  );
}

/** Mirrors a dashboard KPI tile (label, big tabular number, delta). */
export function KpiCardSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("gap-3 p-5", className)} role="status" aria-label="指标加载中">
      <Skeleton className="h-3.5 w-20" />
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-3 w-24" />
    </Card>
  );
}
