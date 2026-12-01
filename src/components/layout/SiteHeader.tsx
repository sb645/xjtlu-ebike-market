"use client";

import type { ActiveRole } from "@prisma/client";
import {
  ArrowLeftRight,
  CalendarCheck,
  ChartLine,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Store,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMenu}
          className={cn("flex shrink-0 items-center gap-2.5 rounded-lg", focusRingClass)}
        >
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
            西浦
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-ink">XJTLU 二手电动车平台</span>
            <span className="hidden text-[11px] text-muted sm:block">
              校园规范流转 · 实时行情分析
            </span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="主导航" className="hidden flex-1 items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} active={isActivePath(pathname, item.href)} />
          ))}
        </nav>

        {/* Desktop account area */}
        <div className="ml-auto hidden items-center gap-2 lg:flex">
          {user && activeRole ? (
            <>
              <RoleBadge role={activeRole} />
              <Link
                href="/profile"
                className={cn(
                  "inline-flex h-8 max-w-40 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-ink transition-colors hover:bg-canvas",
                  isActivePath(pathname, "/profile") && "bg-canvas",
                  focusRingClass,
                )}
                title={user.email}
              >
                <UserRound aria-hidden="true" className="size-4 shrink-0 text-muted" />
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
                注册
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
              "inline-flex size-10 items-center justify-center rounded-lg text-ink transition-colors hover:bg-canvas",
              focusRingClass,
            )}
          >
            {menuOpen ? (
              <X aria-hidden="true" className="size-5" />
            ) : (
              <Menu aria-hidden="true" className="size-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile panel */}
      <div
        id="site-mobile-menu"
        hidden={!menuOpen}
        className="border-t border-border bg-surface lg:hidden"
      >
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 sm:px-6">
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

          <div className="border-t border-border pt-4">
            {user && activeRole ? (
              <div className="flex flex-col gap-3">
                <Link
                  href="/profile"
                  onClick={closeMenu}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-canvas",
                    focusRingClass,
                  )}
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-canvas text-muted ring-1 ring-border">
                    <UserRound aria-hidden="true" className="size-4" />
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
                  注册
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {actionError ? (
        <div role="alert" className="border-t border-danger/20 bg-danger/8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs text-danger sm:px-6 lg:px-8">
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
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
  block?: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
        block ? "h-11" : "h-9",
        focusRingClass,
        active ? "bg-brand/8 text-brand" : "text-muted hover:bg-canvas hover:text-ink",
        item.roleEntry && !active && "text-ink",
        item.roleEntry && "font-semibold",
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {item.label}
      {item.roleEntry ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            active ? "bg-brand" : "bg-accent",
            block && "ml-auto",
          )}
        />
      ) : null}
    </Link>
  );
}
