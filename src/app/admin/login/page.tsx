import type { Metadata } from "next";
import { ArrowLeft, FileClock, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { AdminLoginForm, type AdminDemoConfig } from "@/components/auth/AdminLoginForm";
import { AuthShowcase, type AuthShowcaseFeature } from "@/components/auth/AuthShowcase";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { buttonVariants, Card, CardContent, CardFooter, CardHeader } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/seed/catalog";

export const metadata: Metadata = {
  title: "管理员登录 · XJTLU 二手电动车平台",
};

const GOVERNANCE: readonly AuthShowcaseFeature[] = [
  {
    icon: TriangleAlert,
    title: "异常定价自动预警",
    detail: "挂牌价偏离原价常规区间时自动进入「定价待核查」，管理员一键通过或驳回。",
  },
  {
    icon: Users,
    title: "用户治理与权限边界",
    detail: "按身份能力管理买家 / 卖家账号，封禁与解封均需填写原因。",
  },
  {
    icon: FileClock,
    title: "全量审计日志 · 安全 CSV",
    detail: "每一次管理操作都写入审计日志；CSV 导出带 UTF-8 BOM 并防公式注入。",
  },
];

export default async function AdminLoginPage() {
  const demoMode = process.env.DEMO_MODE === "true";
  const demo: AdminDemoConfig | null = demoMode
    ? { email: DEMO_ACCOUNTS.admin.email, label: DEMO_ACCOUNTS.admin.label, password: DEMO_PASSWORD }
    : null;

  const session = await getSessionContext().catch(() => null);
  const alreadyAdmin = session?.activeRole === "ADMIN";

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8">
      <AuthShowcase
        className="order-2 lg:order-1 lg:col-span-5"
        eyebrow="Governance · 平台治理"
        statement={
          <>
            看得见的
            <span className="xj-gradient-text">数据大盘</span>
            ，
            <br />
            可追溯的每一次审核。
          </>
        }
        description="管理员视角独立于买卖身份，不参与车辆交易，仅用于定价核查、用户治理与全站数据分析。"
        features={GOVERNANCE}
      />

      <section className="order-1 flex flex-col justify-center lg:order-2 lg:col-span-7">
        <MotionSection as="div" trigger="mount" className="mx-auto w-full max-w-md space-y-5">
          <Card className="relative overflow-hidden">
            <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
            <CardHeader className="items-start gap-4 pt-6 pb-4">
              <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-[linear-gradient(140deg,#010544,#2a1a8c_55%,#6d28d9)] text-white shadow-[0_10px_24px_-12px_rgba(1,5,68,0.8)] ring-1 ring-white/10">
                <ShieldCheck aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </span>
              <div className="space-y-1.5">
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">平台管理后台</h1>
                <p className="text-sm leading-relaxed text-muted">
                  仅限平台管理员使用，用于车辆定价核查、用户管理与全站数据看板。师生账号请使用普通登录入口。
                </p>
              </div>
            </CardHeader>
            <CardContent>
              {alreadyAdmin ? (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-canvas px-3 py-2.5 text-sm">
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
              <FileClock aria-hidden="true" className="size-3.5 text-iris" />
              所有管理操作均会记录审计日志。
            </CardFooter>
          </Card>

          <Link
            href="/login"
            className="mx-auto flex w-fit items-center justify-center gap-1.5 rounded text-sm text-muted hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            返回师生登录
          </Link>
        </MotionSection>
      </section>
    </div>
  );
}
