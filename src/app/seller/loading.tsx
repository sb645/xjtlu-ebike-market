import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Card, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Seller workbench skeleton: header → 5 KPI tiles → tabs → listing/reservation rows. */
export default function SellerWorkbenchLoading() {
  return (
    <div
      aria-busy="true"
      className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}
    >
      <span className="sr-only" role="status">
        卖家工作台加载中
      </span>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-44" />
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      </div>

      {/* KPI summary */}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i}>
            <Card className="h-full gap-2 px-4 py-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
              <Skeleton className="h-8 w-12" />
              <Skeleton className="h-3 w-24" />
            </Card>
          </li>
        ))}
      </ul>

      {/* Tab strip */}
      <div className="inline-flex gap-1 rounded-2xl border border-border/80 bg-white/70 p-1">
        <div className="flex h-10 items-center gap-2 rounded-xl bg-white px-4 shadow-[0_1px_2px_rgba(1,5,68,0.08)] ring-1 ring-border/80">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex h-10 items-center gap-2 px-4">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>

      <div className="space-y-4">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-border/80 bg-white/60 p-1">
          {[64, 80, 80, 96].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-xl" style={{ width: `${w}px` }} />
          ))}
        </div>

        <ul className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i}>
              <Card className="h-full">
                <div className="flex items-start justify-between gap-3 px-4 pt-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <div className="space-y-3 px-4 pt-3 pb-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-4 w-52 sm:col-span-2" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Skeleton className="h-8 w-20 rounded-lg" />
                    <Skeleton className="h-8 w-24 rounded-lg" />
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
