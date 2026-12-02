import { MidnightAurora } from "@/components/brand/XjtluBrandMarks";
import { Skeleton, VehicleCardSkeleton } from "@/components/ui";

/** Market hall skeleton: Midnight hero bento → filter dock → 4:3 vehicle card grid. */
export default function MarketLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only" role="status">
        市场大厅加载中
      </span>

      {/* Midnight hero */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-brand">
        <MidnightAurora />
        <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
          <div className="space-y-6 lg:col-span-7">
            <Skeleton tone="dark" className="h-8 w-44 rounded-lg" />
            <Skeleton tone="dark" className="h-6 w-64 max-w-full rounded-full" />
            <div className="space-y-3">
              <Skeleton tone="dark" className="h-10 w-4/5 rounded-lg sm:h-12" />
              <Skeleton tone="dark" className="h-10 w-3/5 rounded-lg sm:h-12" />
            </div>
            <div className="space-y-2">
              <Skeleton tone="dark" className="h-4 w-full" />
              <Skeleton tone="dark" className="h-4 w-2/3" />
            </div>
            <div className="flex flex-wrap gap-3">
              <Skeleton tone="dark" className="h-12 w-40 rounded-xl" />
              <Skeleton tone="dark" className="h-12 w-36 rounded-xl" />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} tone="dark" className="h-16 rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="grid content-start gap-3 lg:col-span-5">
            <Skeleton tone="dark" className="h-64 rounded-2xl" />
            <Skeleton tone="dark" className="h-32 rounded-2xl" />
          </div>
        </div>
      </section>

      {/* Listing */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-7 w-28" />
          </div>
          <Skeleton className="h-6 w-40 rounded-full" />
        </div>

        {/* Filter dock */}
        <div className="rounded-2xl border border-border/90 bg-white/80 shadow-[0_1px_2px_rgba(1,5,68,0.04)]">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 gap-2">
              <Skeleton className="h-11 flex-1 rounded-xl" />
              <Skeleton className="h-11 w-20 rounded-xl" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-11 w-24 rounded-xl" />
              <Skeleton className="h-11 w-36 rounded-xl" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-border/70 bg-canvas/70 px-4 py-2.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-20 rounded-full" />
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="flex">
              <VehicleCardSkeleton className="w-full" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
