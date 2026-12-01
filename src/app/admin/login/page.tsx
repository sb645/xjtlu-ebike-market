import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AdminLoginForm, type AdminDemoConfig } from "@/components/auth/AdminLoginForm";
import { buttonVariants, Card, CardContent, CardFooter, CardHeader } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/seed/catalog";

export const metadata: Metadata = {
  title: "管理员登录 · XJTLU 二手电动车平台",
};

export default async function AdminLoginPage() {
  const demoMode = process.env.DEMO_MODE === "true";
  const demo: AdminDemoConfig | null = demoMode
    ? { email: DEMO_ACCOUNTS.admin.email, label: DEMO_ACCOUNTS.admin.label, password: DEMO_PASSWORD }
    : null;

  const session = await getSessionContext().catch(() => null);
  const alreadyAdmin = session?.activeRole === "ADMIN";

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-12 sm:py-16">
      <Card>
        <CardHeader className="items-start gap-3 pb-4">
          <span className="inline-flex size-10 items-center justify-center rounded-lg bg-canvas text-brand ring-1 ring-border">
            <ShieldCheck aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-ink">平台管理后台</h1>
            <p className="text-sm leading-relaxed text-muted">
              仅限平台管理员使用，用于车辆定价核查、用户管理与全站数据看板。师生账号请使用普通登录入口。
            </p>
          </div>
        </CardHeader>
        <CardContent>
          {alreadyAdmin ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-sm">
              <span className="text-muted">
                已以管理员身份登录：<span className="font-medium text-ink">{session.user.name}</span>
              </span>
              <Link href="/admin/dashboard" className={buttonVariants({ variant: "outline", size: "sm" })}>
                进入管理后台
              </Link>
            </div>
          ) : null}
          <AdminLoginForm demo={demo} />
        </CardContent>
        <CardFooter className="text-xs text-muted">
          所有管理操作均会记录审计日志。
        </CardFooter>
      </Card>

      <Link
        href="/login"
        className="inline-flex items-center justify-center gap-1.5 self-center rounded text-sm text-muted hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        返回师生登录
      </Link>
    </div>
  );
}
