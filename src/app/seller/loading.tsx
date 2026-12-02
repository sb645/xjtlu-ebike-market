import { Card, Skeleton } from "@/components/ui";

/** Seller workbench skeleton: header → 5 KPI tiles → tabs → listing/reservation rows. */
export default function SellerWorkbenchLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only" role="status">
        卖家工作台加载中
      </span>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-8 w-36" />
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
            <Card className="h-full gap-1.5 px-4 py-3.5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-3 w-24" />
            </Card>
          </li>
        ))}
      </ul>

      {/* Tab strip */}
      <div className="flex gap-1 border-b border-border">
        <div className="-mb-px flex h-11 items-center gap-2 border-b-2 border-brand/30 px-3">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex h-11 items-center gap-2 px-3">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[64, 80, 80, 64].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${w}px` }} />
          ))}
        </div>

        <ul className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i}>
              <Card className="h-full">
                <div className="flex items-start justify-between gap-3 px-4 pt-4">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded-md" />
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
