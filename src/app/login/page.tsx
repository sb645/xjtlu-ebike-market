import type { Metadata } from "next";
import { CalendarCheck, ChartLine, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { LoginForm, type LoginDemoConfig, type LoginRole } from "@/components/auth/LoginForm";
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

const HIGHLIGHTS = [
  {
    icon: CalendarCheck,
    title: "买家视角",
    detail: "浏览全校在售车辆，收藏、预约看车并跟踪交割进度。",
  },
  {
    icon: Store,
    title: "卖家视角",
    detail: "发布车辆、处理预约请求；卖家账号同样可以切回买家视角买车。",
  },
  {
    icon: ChartLine,
    title: "校园行情",
    detail: "按校区、品牌与车龄查看真实成交行情，定价更有依据。",
  },
] as const;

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
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1fr_420px] lg:items-start lg:px-8">
      <section className="order-2 space-y-6 lg:order-1 lg:pt-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            登录西浦二手电动车平台
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            面向西交利物浦大学师生的校内二手电动车流转平台。登录时请明确选择买家或卖家身份，系统将按身份开放对应功能与数据。
          </p>
        </div>

        <ul className="space-y-4">
          {HIGHLIGHTS.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="flex gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand ring-1 ring-border">
                <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{title}</p>
                <p className="text-sm leading-relaxed text-muted">{detail}</p>
              </div>
            </li>
          ))}
        </ul>

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          使用 @student.xjtlu.edu.cn / @xjtlu.edu.cn 邮箱注册的账号会显示校内认证标识。
        </p>
      </section>

      <section className="order-1 space-y-4 lg:order-2">
        {session ? (
          <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm">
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
      </section>
    </div>
  );
}
