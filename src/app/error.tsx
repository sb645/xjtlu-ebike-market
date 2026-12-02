"use client";

import { AlertTriangle, ArrowLeft, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { MidnightAurora } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import {
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { cn } from "@/lib/utils";

/** Only the opaque server-log digest is ever surfaced — never message/stack. */
function readDigest(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "digest" in error) {
    const digest = (error as { digest?: unknown }).digest;
    return typeof digest === "string" && digest.length > 0 ? digest : null;
  }
  return null;
}

export default function RouteError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  /** Next ≥16.2: re-fetches and re-renders the segment. */
  retry?: () => void;
  /** Clears the boundary state without re-fetching. */
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("[route-error]", error);
  }, [error]);

  const digest = readDigest(error);
  const reload = () => (retry ?? reset)?.();

  return (
    <div className={cn(PAGE_CONTAINER, "flex justify-center py-12 sm:py-16")}>
      <Card className="w-full max-w-3xl overflow-hidden md:flex-row" role="alert">
        <div className="relative isolate flex min-h-44 flex-col justify-end overflow-hidden bg-brand p-6 text-white md:w-2/5">
          <MidnightAurora />
          <div className="relative space-y-2">
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-white/10 text-[#f9a8d4] ring-1 ring-white/15 backdrop-blur-md">
              <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={1.75} />
            </span>
            <p className="text-2xl font-semibold tracking-[-0.02em]">
              <span className="xj-gradient-text">稍等片刻</span>
            </p>
            <p className="text-xs text-white/60">Something went wrong · 我们正在恢复</p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <CardHeader className="items-start gap-3 pt-6">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-danger">页面异常</p>
              <CardTitle className="text-lg">页面加载遇到一点问题，请重试或返回市场大厅</CardTitle>
              <CardDescription>
                可能是网络波动或服务暂时繁忙。你的预约与收藏数据不会因此丢失，稍后重试通常即可恢复。
              </CardDescription>
            </div>
          </CardHeader>
          {digest ? (
            <CardContent>
              <p className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/80 bg-canvas px-3 py-1 text-xs text-muted">
                <span className="shrink-0">错误编号</span>
                <code className="truncate font-mono text-ink tabular-nums">{digest}</code>
              </p>
            </CardContent>
          ) : null}
          <CardFooter className="mt-auto flex-wrap justify-end">
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft aria-hidden="true" />
              返回市场大厅
            </Link>
            <Button variant="primary" onClick={reload}>
              <RotateCw aria-hidden="true" />
              重新加载
            </Button>
          </CardFooter>
        </div>
      </Card>
    </div>
  );
}
