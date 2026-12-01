import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "西交利物浦大学二手电动车交易平台",
  description:
    "面向西交利物浦大学（XJTLU）师生的校内二手电动车交易、身份分级权限管理与数据分析看板平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen flex flex-col bg-canvas text-ink antialiased">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
                西浦
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink">
                  XJTLU 二手电动车平台
                </p>
                <p className="text-[11px] text-muted">
                  校园规范流转 · 实时行情分析
                </p>
              </div>
            </Link>

            <nav className="flex items-center gap-4 text-sm font-medium text-muted">
              <Link
                href="/"
                className="transition-colors hover:text-brand"
              >
                市场大厅
              </Link>
              <Link
                href="/#market-preview"
                className="transition-colors hover:text-brand"
              >
                校园行情
              </Link>
              <Link
                href="/api/v1/health"
                className="hidden sm:inline-block transition-colors hover:text-brand"
              >
                系统状态
              </Link>
              <span className="inline-flex items-center rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink">
                登录入口（Phase 1 接入）
              </span>
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-border bg-surface py-6 text-xs text-muted">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>
              西交利物浦大学学生非官方演示项目 · 演示数据与图片仅作功能展示，不代表官方立场
            </p>
            <p className="tabular-nums">XJTLU E-Bike Platform · Phase 0</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
