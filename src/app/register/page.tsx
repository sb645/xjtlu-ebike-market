import type { Metadata } from "next";
import { BadgeCheck, ChartLine, Store } from "lucide-react";
import Link from "next/link";
import { AuthShowcase, type AuthShowcaseFeature } from "@/components/auth/AuthShowcase";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { buttonVariants, RoleBadge } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "注册 · XJTLU 二手电动车平台",
};

const BENEFITS: readonly AuthShowcaseFeature[] = [
  {
    icon: BadgeCheck,
    title: "西浦邮箱自动认证",
    detail: "@student.xjtlu.edu.cn / @xjtlu.edu.cn 注册即获「校内认证」标识，买卖双方更放心。",
  },
  {
    icon: Store,
    title: "买家账号随时开通卖家",
    detail: "先逛市场，想出手时在个人中心补全联系方式即可一键开通卖家身份。",
  },
  {
    icon: ChartLine,
    title: "同类参考价实时定价",
    detail: "发布车辆时对比同品牌、相近车龄的成交与在售价格，定价更有依据。",
  },
];

export default async function RegisterPage() {
  const session = await getSessionContext().catch(() => null);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8">
      <AuthShowcase
        className="order-2 lg:order-1 lg:col-span-5"
        eyebrow="Join · 加入西浦交易社区"
        statement={
          <>
            用你的
            <span className="xj-gradient-text">西浦邮箱</span>
            ，
            <br />
            开启校园流转。
          </>
        }
        description="注册后即可浏览、收藏与预约看车；卖家账号默认同时具备买车能力，可随时切换视角。"
        features={BENEFITS}
      />

      <section className="order-1 space-y-5 lg:order-2 lg:col-span-7">
        <MotionSection as="div" trigger="mount" className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            Create account · 新用户注册
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">
            注册平台账号
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            先选择你的主要用途。买家账号之后可在个人中心一键开通卖家身份；卖家账号默认同时具备买车能力。
          </p>
        </MotionSection>

        {session ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-white/80 px-4 py-3 text-sm shadow-[0_1px_2px_rgba(1,5,68,0.04)] backdrop-blur">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted">你已登录为</span>
              <span className="font-medium text-ink">{session.user.name}</span>
              <RoleBadge role={session.activeRole} />
            </div>
            <Link href="/profile" className={buttonVariants({ variant: "outline", size: "sm" })}>
              前往个人中心
            </Link>
          </div>
        ) : null}

        <RegisterForm />
      </section>
    </div>
  );
}
