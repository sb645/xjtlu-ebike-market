import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Card, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Buyer workspace skeleton: header → tabs → status pills → reservation cards. */
export default function ReservationsLoading() {
  return (
    <div
      aria-busy="true"
      className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}
    >
      <span className="sr-only" role="status">
        我的预约与收藏加载中
      </span>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-9 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-32 rounded-[10px]" />
      </div>

      {/* Tab strip */}
      <div className="inline-flex gap-1 rounded-2xl border border-border/80 bg-white/70 p-1">
        <div className="flex h-10 items-center gap-2 rounded-xl bg-white px-4 shadow-[0_1px_2px_rgba(1,5,68,0.08)] ring-1 ring-border/80">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex h-10 items-center gap-2 px-4">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-14" />
        </div>
      </div>

      <div className="space-y-4">
        {/* Status filter pills */}
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-border/80 bg-white/60 p-1">
          {[16, 20, 20, 16].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-xl" style={{ width: `${w * 4}px` }} />
          ))}
        </div>

        <ul className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i}>
              <Card className="h-full overflow-hidden">
                <div className="flex gap-4 p-4">
                  <Skeleton className="aspect-[4/3] w-28 shrink-0 rounded-xl sm:w-36" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex gap-1.5">
                      <Skeleton className="h-5 w-20 rounded-md" />
                      <Skeleton className="h-5 w-14 rounded-md" />
                    </div>
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
                <div className="space-y-3 border-t border-border/70 bg-canvas/30 px-4 py-3.5">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-4 w-56 sm:col-span-2" />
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
