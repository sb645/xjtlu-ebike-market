import type { Metadata } from "next";
import { ArrowLeftRight, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AuthShowcase, type AuthShowcaseFeature } from "@/components/auth/AuthShowcase";
import { LoginForm, type LoginDemoConfig, type LoginRole } from "@/components/auth/LoginForm";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { buttonVariants, RoleBadge } from "@/components/ui";
import { getSessionContext, sanitizeNextPath } from "@/lib/auth/session";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/seed/catalog";

export const metadata: Metadata = {
  title: "登录 · XJTLU 二手电动车平台",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const AUTH_PAGES = ["/login", "/register", "/admin/login"];

function resolveNextPath(raw: string | string[] | undefined): string | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  const safe = sanitizeNextPath(raw, "/");
  // Never bounce back into an auth page after logging in.
  if (AUTH_PAGES.some((page) => safe === page || safe.startsWith(`${page}?`))) return null;
  return safe;
}

const CAPABILITIES: readonly AuthShowcaseFeature[] = [
  {
    icon: ShieldCheck,
    title: "西浦邮箱实名认证",
    detail: "使用 @student.xjtlu.edu.cn / @xjtlu.edu.cn 注册，自动获得校内认证标识。",
  },
  {
    icon: ArrowLeftRight,
    title: "买卖双视角硬隔离",
    detail: "同一账号可在买家 / 卖家视角间一键切换，所有操作按当前视角严格校验权限。",
  },
  {
    icon: LockKeyhole,
    title: "接受预约后才解锁联系方式",
    detail: "微信与手机号仅在卖家接受预约后向双方展示，成交后自动重新隐藏。",
  },
];

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const nextPath = resolveNextPath(params.next);
  const initialRole: LoginRole = params.role === "seller" ? "SELLER" : "BUYER";
  const demoMode = process.env.DEMO_MODE === "true";

  const demo: LoginDemoConfig | null = demoMode
    ? {
        password: DEMO_PASSWORD,
        buyer: { email: DEMO_ACCOUNTS.buyer.email, label: DEMO_ACCOUNTS.buyer.label },
        seller: { email: DEMO_ACCOUNTS.seller.email, label: DEMO_ACCOUNTS.seller.label },
      }
    : null;

  const session = await getSessionContext().catch(() => null);

  const continueHref =
    session?.activeRole === "ADMIN"
      ? "/admin/dashboard"
      : session?.activeRole === "SELLER"
        ? "/seller"
        : (nextPath ?? "/");

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8">
      <AuthShowcase
        className="order-2 lg:order-1 lg:col-span-5"
        eyebrow="XJTLU · 校园可信交易"
        statement={
          <>
            一辆车，从
            <span className="xj-gradient-text">西浦实名</span>
            <br />
            到当面交割。
          </>
        }
        description="面向西交利物浦大学师生的校内二手电动车流转平台：实名注册、预约确认后交换联系方式、两校区及四大公寓地标线下验车。"
        features={CAPABILITIES}
      />

      <section className="order-1 flex flex-col justify-center lg:order-2 lg:col-span-7">
        <div className="mx-auto w-full max-w-lg space-y-5">
          <MotionSection as="div" trigger="mount" className="space-y-2">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
              <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
              Sign in · 师生登录
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">
              登录西浦二手电动车平台
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              登录时请明确选择买家或卖家身份，系统将按身份开放对应功能与数据。
            </p>
          </MotionSection>

          {session ? (
            <div className="rounded-2xl border border-border/80 bg-white/80 px-4 py-3 text-sm shadow-[0_1px_2px_rgba(1,5,68,0.04)] backdrop-blur">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted">当前已登录：</span>
                <span className="font-medium text-ink">{session.user.name}</span>
                <RoleBadge role={session.activeRole} />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">如需更换账号或身份，可直接在下方重新登录。</p>
                <Link href={continueHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  继续使用当前账号
                </Link>
              </div>
            </div>
          ) : null}

          <LoginForm nextPath={nextPath} initialRole={initialRole} demo={demo} />
        </div>
      </section>
    </div>
  );
}
