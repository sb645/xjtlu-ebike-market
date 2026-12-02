import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Card, CardContent, CardHeader, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

function ChartCardSkeleton({ chartHeight, className }: { chartHeight: string; className?: string }) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      </CardHeader>
      <CardContent>
        <Skeleton className={cn("w-full rounded-xl", chartHeight)} />
      </CardContent>
    </Card>
  );
}

/** Seller analytics skeleton: header → 6 KPIs → chart row → per-vehicle table. */
export default function SellerDashboardLoading() {
  return (
    <div
      aria-busy="true"
      className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}
    >
      <span className="sr-only" role="status">
        卖家经营看板加载中
      </span>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48 rounded-full" />
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-10 w-28 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
          <Skeleton className="h-4 w-40" />
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} className="gap-2 p-5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3 w-28" />
          </Card>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton className="lg:col-span-2" chartHeight="h-[300px]" />
        <ChartCardSkeleton chartHeight="h-[292px]" />
        <ChartCardSkeleton chartHeight="h-[292px]" />
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </CardHeader>
        <div className="overflow-hidden rounded-b-2xl border-t border-border/70">
          <div className="flex h-11 items-center gap-6 bg-canvas px-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className={cn("h-3", i === 0 ? "w-40" : "w-16")} />
            ))}
          </div>
          <div className="divide-y divide-border">
            {Array.from({ length: 5 }, (_, row) => (
              <div key={row} className="flex h-14 items-center gap-6 px-3">
                <Skeleton className="h-4 w-40" />
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-4 w-16" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
