import { ArrowLeft, BarChart3, MapPinOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MidnightAurora, XjtluCrestLockup } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "页面未找到 · XJTLU 二手电动车平台",
};

export default function NotFound() {
  return (
    <div className={cn(PAGE_CONTAINER, "flex justify-center py-12 sm:py-16")}>
      <Card className="w-full max-w-3xl overflow-hidden md:flex-row">
        <div className="relative isolate flex min-h-52 flex-col justify-between gap-8 overflow-hidden bg-brand p-6 text-white md:w-2/5">
          <MidnightAurora />
          <XjtluCrestLockup className="relative h-7 self-start" />
          <div className="relative">
            <p className="xj-gradient-text text-7xl leading-none font-semibold tracking-[-0.05em] tabular-nums">
              404
            </p>
            <p className="mt-3 text-xs tracking-wide text-white/60">Page not found · 校园地图上没有这一站</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <CardHeader className="items-start gap-3 pt-6">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-iris/10 to-orchid/10 text-iris ring-1 ring-iris/15">
              <MapPinOff aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </span>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-orchid-strong tabular-nums">HTTP 404 · 页面未找到</p>
              <h1 className="text-xl leading-snug font-semibold tracking-[-0.01em] text-ink">
                这个页面不存在或已被移除
              </h1>
              <CardDescription>
                链接可能已过期，或对应车辆已被卖家下架、成交后归档。你可以回到市场大厅继续浏览在售车辆，或查看校园行情了解近期价格。
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 rounded-xl border border-border/80 bg-canvas py-3 pr-4 pl-8 text-sm text-muted marker:text-iris">
              <li>检查地址栏中的链接是否完整、有无多余字符</li>
              <li>从市场大厅重新搜索品牌或型号，找到同类在售车辆</li>
            </ul>
          </CardContent>
          <CardFooter className="mt-auto flex-wrap justify-end">
            <Link href="/market/insights" className={buttonVariants({ variant: "outline" })}>
              <BarChart3 aria-hidden="true" />
              查看校园行情
            </Link>
            <Link href="/" className={buttonVariants({ variant: "primary" })}>
              <ArrowLeft aria-hidden="true" />
              返回市场大厅
            </Link>
          </CardFooter>
        </div>
      </Card>
    </div>
  );
}
