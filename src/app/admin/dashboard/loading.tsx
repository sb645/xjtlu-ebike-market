import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Card, CardContent, CardHeader, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

function ChartCardSkeleton({ chartHeight, className }: { chartHeight: string; className?: string }) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      </CardHeader>
      <CardContent>
        <Skeleton className={cn("w-full rounded-xl", chartHeight)} />
      </CardContent>
    </Card>
  );
}

/** Admin console skeleton: header → view tabs → 6 KPIs → insights → chart matrix → anomaly table. */
export default function AdminDashboardLoading() {
  return (
    <div
      aria-busy="true"
      className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}
    >
      <span className="sr-only" role="status">
        全站数据大盘加载中
      </span>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40 rounded-full" />
          <Skeleton className="h-10 w-52" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Skeleton className="h-10 w-32 rounded-[10px]" />
            <Skeleton className="h-10 w-32 rounded-[10px]" />
            <div className="inline-flex gap-1 rounded-xl border border-border/80 bg-white/80 p-1">
              {[56, 64, 64, 80].map((w, i) => (
                <Skeleton key={i} className="h-8 rounded-lg" style={{ width: `${w}px` }} />
              ))}
            </div>
          </div>
          <Skeleton className="h-4 w-44" />
        </div>
      </header>

      {/* View tabs */}
      <div className="-mx-4 flex gap-1 overflow-x-auto border-b border-border/80 px-4 sm:mx-0 sm:px-0">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className={cn(
              "-mb-px flex h-12 shrink-0 items-center gap-2 border-b-2 px-3",
              i === 0 ? "border-iris/40" : "border-transparent",
            )}
          >
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} className="gap-2 p-5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3 w-28" />
          </Card>
        ))}
      </section>

      {/* Insights row */}
      <section className="space-y-3">
        <Skeleton className="h-6 w-32" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Card key={i} className="gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-3 w-12" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Chart matrix */}
      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton className="lg:col-span-2" chartHeight="h-[320px]" />
        <ChartCardSkeleton chartHeight="h-[300px]" />
        <ChartCardSkeleton chartHeight="h-[300px]" />
        <ChartCardSkeleton chartHeight="h-[300px]" />
        <ChartCardSkeleton chartHeight="h-[300px]" />
      </section>

      {/* Anomaly table */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-8 w-24 rounded-lg" />
              <Skeleton className="h-8 w-24 rounded-lg" />
            </div>
          </div>
        </CardHeader>
        <div className="overflow-hidden rounded-b-2xl border-t border-border/70">
          <div className="flex h-11 items-center gap-6 bg-canvas px-3">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className={cn("h-3", i === 0 ? "w-40" : "w-14")} />
            ))}
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }, (_, row) => (
              <div key={row} className="flex h-14 items-center gap-6 px-3">
                <Skeleton className="h-4 w-40" />
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-4 w-14" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
