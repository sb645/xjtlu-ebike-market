import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { Card, CardContent, CardFooter, CardHeader, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Vehicle detail skeleton: breadcrumb → gallery + sticky price sidebar → spec/chart cards. */
export default function VehicleDetailLoading() {
  return (
    <div aria-busy="true" className={cn(PAGE_CONTAINER, "py-6 sm:py-8")}>
      <span className="sr-only" role="status">
        车辆详情加载中
      </span>

      {/* Breadcrumb */}
      <div className="mb-6 flex items-center gap-2">
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-3.5 w-3.5" />
        <Skeleton className="h-4 w-44" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        {/* Gallery */}
        <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
          <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i}>
                <Skeleton className="aspect-[4/3] w-full rounded-xl" />
              </li>
            ))}
          </ul>
        </div>

        {/* Sticky price / action sidebar */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:-mx-3 lg:max-h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:overscroll-y-contain lg:px-3 lg:py-1 lg:*:shrink-0 scroll-rail">
          <Card>
            <CardHeader className="gap-3 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-7 w-4/5" />
                <Skeleton className="h-4 w-44" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 rounded-2xl border border-iris/10 bg-gradient-to-br from-iris/[0.05] via-white to-orchid/[0.06] p-4">
                <div className="flex items-baseline gap-3">
                  <Skeleton className="h-9 w-32" />
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <Skeleton className="h-3.5 w-56" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-white px-3 py-2.5">
                    <Skeleton className="size-7 rounded-lg" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3 w-12" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </div>
                ))}
              </div>
              <Skeleton className="h-10 w-full rounded-[10px]" />
            </CardContent>
            <CardFooter className="justify-between">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </CardFooter>
          </Card>

          {/* Seller card */}
          <Card>
            <CardHeader className="flex-row items-center gap-3">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-40" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-3/4" />
            </CardContent>
          </Card>
        </aside>

        {/* Main column below gallery */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {Array.from({ length: 9 }, (_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3 w-14" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-20 rounded-md" />
                <Skeleton className="h-5 w-14 rounded-md" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-5/6" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-60 max-w-full" />
                </div>
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[260px] w-full rounded-xl" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
