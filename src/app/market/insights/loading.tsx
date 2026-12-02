import { Card, CardContent, CardHeader, Skeleton } from "@/components/ui";

function ChartCardSkeleton() {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[340px] w-full rounded-lg" />
      </CardContent>
    </Card>
  );
}

/** Public insights skeleton: header → 4 headline KPIs → 2×2 chart matrix. */
export default function InsightsLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only" role="status">
        校园行情加载中
      </span>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full space-y-2">
          <Skeleton className="h-9 w-80 max-w-full" />
          <div className="max-w-2xl space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <div className="flex flex-col items-start gap-1.5 lg:items-end">
          <Skeleton className="h-6 w-40 rounded-md" />
          <Skeleton className="h-3 w-48" />
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="gap-2 p-5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-3 w-24" />
          </Card>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <ChartCardSkeleton key={i} />
        ))}
      </section>
    </div>
  );
}
