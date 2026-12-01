import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader, type SiteHeaderUser } from "@/components/layout/SiteHeader";
import { getSessionContext, type SessionContext } from "@/lib/auth/session";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "西交利物浦大学二手电动车交易平台",
  description:
    "面向西交利物浦大学（XJTLU）师生的校内二手电动车交易、身份分级权限管理与数据分析看板平台",
};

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
        <SiteHeader user={headerUser} activeRole={session?.activeRole ?? null} />

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border bg-surface py-6 text-xs text-muted">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>
              西交利物浦大学学生非官方演示项目 · 演示数据与图片仅作功能展示，不代表官方立场
            </p>
            <p className="tabular-nums">XJTLU E-Bike Platform · Phase 1</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
