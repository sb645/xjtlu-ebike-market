import { MidnightAurora } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Skeleton, VehicleCardSkeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Market hall skeleton: full-bleed Midnight hero → filter dock → 4:3 vehicle card grid. */
export default function MarketLoading() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        市场大厅加载中
      </span>

      {/* Full-bleed Midnight hero */}
      <section className="relative isolate overflow-hidden bg-brand">
        <MidnightAurora />
        <div
          className={cn(
            PAGE_CONTAINER,
            "relative grid gap-8 py-8 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:py-14",
          )}
        >
          <div className="space-y-6 lg:col-span-7">
            <Skeleton tone="dark" className="h-8 w-44 rounded-lg" />
            <Skeleton tone="dark" className="h-6 w-64 max-w-full rounded-full" />
            <div className="space-y-3">
              <Skeleton tone="dark" className="h-10 w-4/5 rounded-lg sm:h-12" />
              <Skeleton tone="dark" className="h-10 w-3/5 rounded-lg sm:h-12" />
            </div>
            <div className="space-y-2">
              <Skeleton tone="dark" className="h-4 w-full max-w-xl" />
              <Skeleton tone="dark" className="h-4 w-2/3 max-w-md" />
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
            <Skeleton tone="dark" className="h-56 rounded-2xl" />
            <Skeleton tone="dark" className="h-64 rounded-2xl" />
          </div>
        </div>
        <div aria-hidden="true" className="xj-hairline absolute inset-x-0 bottom-0 h-0.5" />
      </section>

      {/* Listing */}
      <div className={cn(PAGE_CONTAINER, "pt-10 pb-8 sm:pt-12")}>
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-7 w-28" />
            </div>
            <Skeleton className="h-6 w-40 rounded-full" />
          </div>

          {/* Filter dock: command row over the refine strip */}
          <div className="rounded-2xl border border-border/80 bg-white/90">
            <div className="flex flex-wrap items-center gap-2 p-1.5 sm:flex-nowrap">
              <Skeleton className="h-11 w-full rounded-xl sm:w-auto sm:flex-1" />
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <Skeleton className="h-10 w-20 rounded-full lg:hidden" />
                <Skeleton className="ml-auto h-4 w-14 sm:ml-1.5" />
                <Skeleton className="h-10 w-32 rounded-full lg:h-9" />
              </div>
            </div>
            <div className="hidden items-center gap-2 border-t border-border/60 p-2 lg:flex">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-9 w-[6.5rem] rounded-full" />
              ))}
              <Skeleton className="ml-3 h-9 w-56 rounded-full" />
              <Skeleton className="ml-3 h-9 w-40 rounded-full" />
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
    </div>
  );
}
