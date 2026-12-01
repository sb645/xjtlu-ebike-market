import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { buttonVariants, RoleBadge } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "注册 · XJTLU 二手电动车平台",
};

export default async function RegisterPage() {
  const session = await getSessionContext().catch(() => null);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">注册平台账号</h1>
        <p className="text-sm leading-relaxed text-muted">
          先选择你的主要用途。买家账号之后可在个人中心一键开通卖家身份；卖家账号默认同时具备买车能力。
        </p>
      </div>

      {session ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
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
    </div>
  );
}
