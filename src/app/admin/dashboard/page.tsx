import type { Metadata } from "next";
import { ArrowLeft, LogIn, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/analytics/AdminDashboardClient";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  RoleBadge,
} from "@/components/ui";
import { can } from "@/lib/auth/policy";
import { getSessionContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "全站数据大盘 · XJTLU 二手电动车平台",
};

export default async function AdminDashboardPage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/admin/login");
  }

  if (!can(session.actor, "admin:dashboard_read")) {
    return (
      <MotionSection
        as="div"
        trigger="mount"
        className={cn(PAGE_CONTAINER, "flex justify-center py-16")}
      >
        <Card className="relative w-full max-w-md overflow-hidden">
          <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
          <CardHeader className="items-start gap-3 pt-6">
            <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-warning/15 to-orchid/10 text-warning ring-1 ring-warning/20">
              <ShieldAlert aria-hidden="true" className="size-5" />
            </span>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-orchid-strong tabular-nums">HTTP 403 · 权限受限</p>
              <CardTitle className="text-lg">当前身份无权查看全站数据大盘</CardTitle>
              <CardDescription>
                全站大盘仅对管理员账号开放，且需以管理员身份登录。普通买家 / 卖家账号可前往「校园行情」查看公开统计。
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-canvas px-3 py-2.5 text-sm">
              <span className="min-w-0 truncate text-muted">
                当前登录：<span className="font-medium text-ink">{session.user.name}</span>
              </span>
              <RoleBadge role={session.activeRole} />
            </div>
          </CardContent>
          <CardFooter className="flex-wrap justify-end">
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft aria-hidden="true" />
              返回市场大厅
            </Link>
            <Link href="/admin/login" className={buttonVariants({ variant: "primary" })}>
              <LogIn aria-hidden="true" />
              前往管理员登录
            </Link>
          </CardFooter>
        </Card>
      </MotionSection>
    );
  }

  const initialData = await getAdminDashboardAnalytics(session.actor, "30d");
  return <AdminDashboardClient initialData={initialData} />;
}
