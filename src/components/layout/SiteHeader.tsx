"use client";

import type { ActiveRole } from "@prisma/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeftRight,
  CalendarCheck,
  ChartLine,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Store,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useState } from "react";
import { XjtluHeaderLogo } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { EASE_OUT_EXPO, SlidingTabPill } from "@/components/motion/MotionPrimitives";
import { Button, buttonVariants, focusRingClass, RoleBadge } from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Minimal, non-sensitive user snapshot passed down from the root layout. */
export interface SiteHeaderUser {
  id: string;
  name: string;
  email: string;
  studentVerified: boolean;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
}

export interface SiteHeaderProps {
  user: SiteHeaderUser | null;
  activeRole: ActiveRole | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Role-specific entry: rendered with extra emphasis. */
  roleEntry?: boolean;
}

const COMMON_NAV: readonly NavItem[] = [
  { href: "/", label: "市场大厅", icon: House },
  { href: "/market/insights", label: "校园行情", icon: ChartLine },
];

const ROLE_NAV: Record<ActiveRole, NavItem> = {
  BUYER: { href: "/reservations", label: "我的预约", icon: CalendarCheck, roleEntry: true },
  SELLER: { href: "/seller", label: "卖家工作台", icon: Store, roleEntry: true },
  ADMIN: { href: "/admin/dashboard", label: "管理后台", icon: LayoutDashboard, roleEntry: true },
};

/** Pages that only make sense for one perspective; switching away should leave them. */
const ROLE_SCOPED_PREFIXES = ["/seller", "/reservations"];

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SwitchRoleResponse {
  activeRole: "BUYER" | "SELLER";
}

export function SiteHeader({ user, activeRole }: SiteHeaderProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const navId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"switch" | "logout" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const navItems: NavItem[] = activeRole
    ? [...COMMON_NAV, ROLE_NAV[activeRole]]
    : [...COMMON_NAV];

  const canSwitch =
    !!user && user.canBuy && user.isSeller && !user.isAdmin && activeRole !== "ADMIN";
  const switchTarget: "BUYER" | "SELLER" = activeRole === "SELLER" ? "BUYER" : "SELLER";
  const switchLabel = switchTarget === "SELLER" ? "切换为卖家视角" : "切换为买家视角";
  const initial = user ? user.name.trim().charAt(0) || "西" : "";

  async function handleSwitchRole() {
    setPendingAction("switch");
    setActionError(null);
    try {
      const res = await apiFetch<SwitchRoleResponse>("/api/v1/auth/switch-role", {
        method: "POST",
        body: { targetRole: switchTarget },
      });
      setMenuOpen(false);
      const onScopedPage = ROLE_SCOPED_PREFIXES.some((prefix) => isActivePath(pathname, prefix));
      if (onScopedPage) {
        router.push(res.activeRole === "SELLER" ? "/seller" : "/");
      }
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof ApiClientError ? error.message : "身份切换失败，请稍后重试",
      );
    } finally {
      setPendingAction(null);
    }
  }

  async function handleLogout() {
    setPendingAction("logout");
    setActionError(null);
    try {
      await apiFetch<{ ok: true }>("/api/v1/auth/logout", {
        method: "POST",
        body: {},
        redirectOnUnauthorized: false,
      });
    } catch (error) {
      // An already-expired session is effectively logged out; surface anything else.
      if (!(error instanceof ApiClientError && error.status === 401)) {
        setActionError(
          error instanceof ApiClientError ? error.message : "退出登录失败，请稍后重试",
        );
        setPendingAction(null);
        return;
      }
    }
    setMenuOpen(false);
    setPendingAction(null);
    router.push("/login");
    router.refresh();
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40">
      <div aria-hidden="true" className="xj-hairline h-0.5" />
      <div className="border-b border-border/70 bg-white/75 shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_10px_30px_-24px_rgba(1,5,68,0.35)] backdrop-blur-xl backdrop-saturate-150">
        <div className={cn(PAGE_CONTAINER, "flex h-16 items-center gap-4 lg:gap-6")}>
          {/* Brand */}
          <Link
            href="/"
            onClick={closeMenu}
            className={cn("group flex min-w-0 shrink-0 items-center gap-3 rounded-lg", focusRingClass)}
          >
            <XjtluHeaderLogo className="h-[21px] transition-opacity duration-200 group-hover:opacity-85 sm:h-6" />
            <span
              aria-hidden="true"
              className="hidden h-7 w-px bg-gradient-to-b from-transparent via-border to-transparent sm:block"
            />
            <span className="hidden leading-tight sm:block">
              <span className="block text-[13px] font-semibold tracking-[-0.01em] text-ink">
                二手电动车平台
              </span>
              <span className="block text-[11px] text-muted tabular-nums">
                E-Bike Exchange · 2006–2026
              </span>
            </span>
          </Link>

          {/* Desktop navigation — Midnight-on-white segmented capsule with a sliding pill */}
          <nav aria-label="主导航" className="hidden lg:block">
            <ul className="relative isolate flex items-center gap-0.5 rounded-full border border-border/70 bg-white/60 p-1 shadow-[0_1px_2px_rgba(1,5,68,0.04)]">
              {navItems.map((item) => (
                <li key={item.href}>
                  <NavLink
                    item={item}
                    active={isActivePath(pathname, item.href)}
                    pillLayoutId={`${navId}-nav-pill`}
                  />
                </li>
              ))}
            </ul>
          </nav>

          {/* Desktop account area */}
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            {user && activeRole ? (
              <>
                <RoleBadge role={activeRole} className="shadow-[0_1px_2px_rgba(1,5,68,0.06)]" />
                <Link
                  href="/profile"
                  className={cn(
                    "inline-flex h-9 max-w-44 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm font-medium text-ink transition-colors",
                    isActivePath(pathname, "/profile")
                      ? "border-border bg-white"
                      : "border-transparent hover:border-border hover:bg-white",
                    focusRingClass,
                  )}
                  title={user.email}
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#010544,#6d28d9,#ce57c1,#0d9488,#010544)] p-[1.5px]"
                  >
                    <span className="inline-flex size-full items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-white">
                      {initial}
                    </span>
                  </span>
                  <span className="truncate">{user.name}</span>
                </Link>
                {canSwitch ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSwitchRole}
                    loading={pendingAction === "switch"}
                    disabled={pendingAction !== null}
                  >
                    {pendingAction === "switch" ? null : <ArrowLeftRight aria-hidden="true" />}
                    {switchLabel}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  loading={pendingAction === "logout"}
                  disabled={pendingAction !== null}
                >
                  {pendingAction === "logout" ? null : <LogOut aria-hidden="true" />}
                  退出登录
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  登录
                </Link>
                <Link href="/register" className={buttonVariants({ variant: "primary", size: "sm" })}>
                  注册西浦账号
                </Link>
              </>
            )}
          </div>

          {/* Mobile: compact role badge + menu toggle */}
          <div className="ml-auto flex items-center gap-2 lg:hidden">
            {user && activeRole ? <RoleBadge role={activeRole} /> : null}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-mobile-menu"
              aria-label={menuOpen ? "关闭导航菜单" : "打开导航菜单"}
              onClick={() => setMenuOpen((open) => !open)}
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-xl border border-border/70 bg-white/70 text-ink shadow-[0_1px_2px_rgba(1,5,68,0.05)] transition-colors hover:bg-white",
                focusRingClass,
              )}
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.span
                  key={menuOpen ? "close" : "open"}
                  initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
                  transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                  className="inline-flex"
                >
                  {menuOpen ? (
                    <X aria-hidden="true" className="size-5" />
                  ) : (
                    <Menu aria-hidden="true" className="size-5" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence initial={false}>
        {menuOpen ? (
          <motion.div
            key="site-mobile-menu"
            id="site-mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
            className="overflow-hidden border-b border-border/70 bg-white/95 shadow-[0_24px_48px_-28px_rgba(1,5,68,0.45)] backdrop-blur-xl lg:hidden"
          >
            <div className={cn(PAGE_CONTAINER, "space-y-4 py-4")}>
              <nav aria-label="主导航（移动端）" className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    active={isActivePath(pathname, item.href)}
                    onNavigate={closeMenu}
                    block
                  />
                ))}
              </nav>

              <div className="border-t border-border/70 pt-4">
                {user && activeRole ? (
                  <div className="flex flex-col gap-3">
                    <Link
                      href="/profile"
                      onClick={closeMenu}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-canvas",
                        focusRingClass,
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#010544,#6d28d9,#ce57c1,#0d9488,#010544)] p-[1.5px]"
                      >
                        <span className="inline-flex size-full items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                          {initial}
                        </span>
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {user.name}
                        </span>
                        <span className="block truncate text-xs text-muted">{user.email}</span>
                      </span>
                    </Link>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {canSwitch ? (
                        <Button
                          variant="outline"
                          onClick={handleSwitchRole}
                          loading={pendingAction === "switch"}
                          disabled={pendingAction !== null}
                        >
                          {pendingAction === "switch" ? null : <ArrowLeftRight aria-hidden="true" />}
                          {switchLabel}
                        </Button>
                      ) : null}
                      <Button
                        variant="secondary"
                        onClick={handleLogout}
                        loading={pendingAction === "logout"}
                        disabled={pendingAction !== null}
                      >
                        {pendingAction === "logout" ? null : <LogOut aria-hidden="true" />}
                        退出登录
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      onClick={closeMenu}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      登录
                    </Link>
                    <Link
                      href="/register"
                      onClick={closeMenu}
                      className={buttonVariants({ variant: "primary" })}
                    >
                      注册西浦账号
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {actionError ? (
        <div role="alert" className="border-b border-danger/20 bg-danger/8 backdrop-blur-xl">
          <div
            className={cn(
              PAGE_CONTAINER,
              "flex items-center justify-between gap-3 py-2 text-xs text-danger",
            )}
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className={cn("rounded font-medium underline-offset-2 hover:underline", focusRingClass)}
            >
              知道了
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function NavLink({
  item,
  active,
  onNavigate,
  block = false,
  pillLayoutId,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
  block?: boolean;
  /** Desktop only: renders the shared sliding indicator behind the active item. */
  pillLayoutId?: string;
}) {
  const Icon = item.icon;

  if (block) {
    return (
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors",
          focusRingClass,
          active
            ? "bg-brand text-white shadow-[0_6px_16px_-8px_rgba(1,5,68,0.6)]"
            : "text-ink hover:bg-canvas",
          item.roleEntry && "font-semibold",
        )}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {item.label}
        {item.roleEntry ? (
          <span
            aria-hidden="true"
            className={cn("ml-auto size-1.5 rounded-full", active ? "bg-[#2dd4bf]" : "bg-accent")}
          />
        ) : null}
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-8 items-center rounded-full px-3.5 text-sm font-medium transition-colors duration-200",
        focusRingClass,
        active ? "text-brand" : "text-muted hover:text-ink",
        item.roleEntry && !active && "text-ink",
        item.roleEntry && "font-semibold",
      )}
    >
      {active && pillLayoutId ? (
        <SlidingTabPill
          layoutId={pillLayoutId}
          radius={999}
          className="z-0 bg-white shadow-[0_1px_2px_rgba(1,5,68,0.1),0_6px_16px_-8px_rgba(109,40,217,0.45)] ring-1 ring-border/80"
        />
      ) : null}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {item.label}
        {item.roleEntry ? (
          <span aria-hidden="true" className="relative inline-flex size-1.5">
            <span className="absolute inset-0 rounded-full bg-accent opacity-60 animate-live-ping motion-reduce:animate-none" />
            <span className="relative inline-flex size-1.5 rounded-full bg-accent" />
          </span>
        ) : null}
      </span>
    </Link>
  );
}
