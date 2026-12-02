import { ArrowLeft, BarChart3, MapPinOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "页面未找到 · XJTLU 二手电动车平台",
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-7xl justify-center px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Card className="w-full max-w-lg">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-brand/8 text-brand ring-1 ring-brand/15">
            <MapPinOff aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted tabular-nums">HTTP 404 · 页面未找到</p>
            <h1 className="text-lg leading-snug font-semibold text-ink">这个页面不存在或已被移除</h1>
            <CardDescription>
              链接可能已过期，或对应车辆已被卖家下架、成交后归档。你可以回到市场大厅继续浏览在售车辆，或查看校园行情了解近期价格。
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 rounded-lg border border-border bg-canvas py-3 pr-4 pl-8 text-sm text-muted">
            <li>检查地址栏中的链接是否完整、有无多余字符</li>
            <li>从市场大厅重新搜索品牌或型号，找到同类在售车辆</li>
          </ul>
        </CardContent>
        <CardFooter className="flex-wrap justify-end">
          <Link href="/market/insights" className={buttonVariants({ variant: "outline" })}>
            <BarChart3 aria-hidden="true" />
            查看校园行情
          </Link>
          <Link href="/" className={buttonVariants({ variant: "primary" })}>
            <ArrowLeft aria-hidden="true" />
            返回市场大厅
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
