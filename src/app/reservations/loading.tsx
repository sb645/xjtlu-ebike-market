import { Card, Skeleton } from "@/components/ui";

/** Buyer workspace skeleton: header → tabs → status pills → reservation cards. */
export default function ReservationsLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only" role="status">
        我的预约与收藏加载中
      </span>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>

      {/* Tab strip */}
      <div className="flex gap-1 border-b border-border">
        <div className="-mb-px flex h-11 items-center gap-2 border-b-2 border-brand/30 px-3">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex h-11 items-center gap-2 px-3">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-14" />
        </div>
      </div>

      <div className="space-y-4">
        {/* Status filter pills */}
        <div className="flex flex-wrap gap-2">
          {[16, 20, 20, 16, 20].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>

        <ul className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i}>
              <Card className="h-full overflow-hidden">
                <div className="flex gap-4 p-4">
                  <Skeleton className="aspect-[4/3] w-28 shrink-0 rounded-lg sm:w-36" />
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
                <div className="space-y-3 border-t border-border px-4 py-3">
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
