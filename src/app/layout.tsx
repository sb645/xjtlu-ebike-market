import type { Metadata, Viewport } from "next";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  MidnightAurora,
  Xjtlu20thMark,
  XjtluCrestLockup,
} from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { SiteHeader, type SiteHeaderUser } from "@/components/layout/SiteHeader";
import { MotionProvider } from "@/components/motion/MotionPrimitives";
import { getSessionContext, type SessionContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "西交利物浦大学二手电动车交易平台",
  description:
    "面向西交利物浦大学（XJTLU）师生的校内二手电动车交易、身份分级权限管理与数据分析看板平台",
};

export const viewport: Viewport = {
  themeColor: "#010544",
};

const FOOTER_LINKS = [
  { href: "/", label: "市场大厅" },
  { href: "/market/insights", label: "校园行情" },
  { href: "/admin/login", label: "管理后台入口" },
] as const;

const FOOTER_PILLARS = ["西浦邮箱实名", "预约后解锁联系方式", "校区与公寓地标验车"] as const;

/**
 * Resolve the session for the global header. A DB hiccup must not take down
 * every page, so failures degrade to the logged-out header.
 */
async function loadHeaderSession(): Promise<SessionContext | null> {
  try {
    return await getSessionContext();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      (error as { digest?: unknown }).digest === "DYNAMIC_SERVER_USAGE"
    ) {
      throw error;
    }
    console.error("[layout] failed to resolve session for header", error);
    return null;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await loadHeaderSession();

  // Only pass the non-sensitive fields the header needs (no contact details).
  const headerUser: SiteHeaderUser | null = session
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        studentVerified: session.user.studentVerified,
        canBuy: session.user.canBuy,
        isSeller: session.user.isSeller,
        isAdmin: session.user.isAdmin,
      }
    : null;

  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col bg-canvas text-ink antialiased">
        <MotionProvider>
          <SiteHeader user={headerUser} activeRole={session?.activeRole ?? null} />

          <main className="flex-1 overflow-x-clip">{children}</main>

          <SiteFooter />
        </MotionProvider>
      </body>
    </html>
  );
}

/** Editorial Midnight footer: official crest, motto, 20th-anniversary mark. */
function SiteFooter() {
  return (
    <footer className="relative isolate mt-12 overflow-hidden bg-brand text-white">
      <MidnightAurora latticeClassName="opacity-[0.06]" />
      <div className={cn(PAGE_CONTAINER, "relative pt-12 pb-8")}>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <XjtluCrestLockup className="h-9 sm:h-10" />
            <div className="space-y-2">
              <p className="text-xl font-semibold tracking-[-0.01em] sm:text-2xl">
                <span className="xj-gradient-text">Light and Wings</span>
                <span className="text-white/40"> · </span>
                博学明道，笃行任事
              </p>
              <p className="max-w-md text-sm leading-relaxed text-white/65">
                西浦校园二手电动车流转平台 —— 实名可信、隐私优先、数据驱动，让每一辆车在校园里安心找到下一位主人。
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {FOOTER_PILLARS.map((pillar) => (
                <li
                  key={pillar}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs text-white/80"
                >
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-[#2dd4bf]" />
                  {pillar}
                </li>
              ))}
            </ul>
          </div>

          <nav aria-label="页脚导航" className="lg:col-span-3">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-white/45 uppercase">
              Explore
            </p>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1 rounded-sm text-sm text-white/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {link.label}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-3.5 text-white/40 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#e48ad9]"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-3 lg:col-span-3">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-white/45 uppercase">
              2006 – 2026
            </p>
            <div className="xj-glass-dark inline-flex items-center gap-3 rounded-2xl px-4 py-3">
              <Xjtlu20thMark inverted className="h-8" />
              <span className="text-xs leading-snug text-white/70">
                西浦二十周年
                <span className="block text-white/45">融合 · Syntegration</span>
              </span>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p className="leading-relaxed">
            西交利物浦大学学生非官方演示项目 · 演示数据与图片仅作功能展示，不代表官方立场
          </p>
          <p className="tabular-nums">XJTLU E-Bike Platform · 2026</p>
        </div>
      </div>
    </footer>
  );
}
