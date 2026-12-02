import { Skeleton, VehicleCardSkeleton } from "@/components/ui";

/** Market hall skeleton: hero strip → filter bar → 4:3 vehicle card grid. */
export default function MarketLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only" role="status">
        市场大厅加载中
      </span>

      {/* Hero strip */}
      <section className="rounded-xl border border-border bg-surface px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full max-w-2xl space-y-3">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-8 w-4/5 sm:h-9 sm:w-96" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Skeleton className="h-10 w-32 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
        </div>
        <ul className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="flex items-start gap-3">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40" />
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Listing */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-3.5 w-36" />
        </div>

        {/* Filter bar */}
        <div className="rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 gap-2">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="h-10 w-20 rounded-lg" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-10 w-24 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border bg-canvas/60 px-4 py-2.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex">
              <VehicleCardSkeleton className="w-full" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
