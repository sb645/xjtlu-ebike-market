"use client";

import { AlertTriangle, ArrowLeft, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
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
    <div className="mx-auto flex max-w-7xl justify-center px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Card className="w-full max-w-lg" role="alert">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-danger/8 text-danger ring-1 ring-danger/20">
            <AlertTriangle aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted">页面异常</p>
            <CardTitle className="text-lg">页面加载遇到一点问题，请重试或返回市场大厅</CardTitle>
            <CardDescription>
              可能是网络波动或服务暂时繁忙。你的预约与收藏数据不会因此丢失，稍后重试通常即可恢复。
            </CardDescription>
          </div>
        </CardHeader>
        {digest ? (
          <CardContent>
            <p className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs text-muted">
              <span className="shrink-0">错误编号</span>
              <code className="truncate font-mono text-ink tabular-nums">{digest}</code>
            </p>
          </CardContent>
        ) : null}
        <CardFooter className="flex-wrap justify-end">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft aria-hidden="true" />
            返回市场大厅
          </Link>
          <Button variant="primary" onClick={reload}>
            <RotateCw aria-hidden="true" />
            重新加载
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
