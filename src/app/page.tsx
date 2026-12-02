import type { ActiveRole } from "@prisma/client";
import {
  ArrowRight,
  ChartLine,
  LayoutDashboard,
  LockKeyhole,
  MapPinned,
  SearchX,
  ShieldCheck,
  Store,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { MarketFilterBar, MarketPagination } from "@/components/market/MarketFilterBar";
import { VehicleCard } from "@/components/market/VehicleCard";
import { buttonVariants, EmptyState } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import { listMarketVehicles, parseMarketSearchParams } from "@/server/services/market.service";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const ASSURANCES: ReadonlyArray<{ icon: LucideIcon; label: string; detail: string }> = [
  { icon: ShieldCheck, label: "西浦邮箱实名", detail: "仅限 @xjtlu.edu.cn 师生注册" },
  { icon: LockKeyhole, label: "预约后解锁联系方式", detail: "卖家确认前不公开微信 / 手机" },
  { icon: MapPinned, label: "五区地标线下验车", detail: "5 项交割清单逐项核对" },
];

interface HeroCta {
  href: string;
  label: string;
  icon: LucideIcon;
}

function heroCtas(role: ActiveRole | null): { primary: HeroCta; secondary?: HeroCta } {
  switch (role) {
    case "SELLER":
      return {
        primary: { href: "/seller", label: "进入卖家工作台", icon: Store },
        secondary: { href: "/market/insights", label: "查看校园行情", icon: ChartLine },
      };
    case "BUYER":
      return {
        primary: { href: "/market/insights", label: "查看校园行情", icon: ChartLine },
      };
    case "ADMIN":
      return {
        primary: { href: "/admin/dashboard", label: "进入数据大盘", icon: LayoutDashboard },
        secondary: { href: "/market/insights", label: "查看校园行情", icon: ChartLine },
      };
    default:
      return {
        primary: { href: "/login", label: "登录预约看车", icon: ArrowRight },
        secondary: { href: "/login?next=%2Fseller", label: "我要发布车辆", icon: Store },
      };
  }
}

export default async function MarketHallPage({ searchParams }: { searchParams: SearchParams }) {
  const [raw, session] = await Promise.all([searchParams, getSessionContext()]);
  const filters = parseMarketSearchParams(raw);
  const result = await listMarketVehicles(filters, session);
  const applied = result.appliedFilters;
  const cta = heroCtas(session?.activeRole ?? null);

  const hasActiveFilters = Boolean(
    applied.q ||
      applied.brand ||
      applied.campusZone ||
      applied.licenseType ||
      applied.batteryType ||
      applied.minPrice !== undefined ||
      applied.maxPrice !== undefined ||
      applied.includeReserved,
  );
  const PrimaryIcon = cta.primary.icon;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Hero — compact, informative, no oversized banner */}
      <section className="rounded-xl border border-border bg-surface px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium tracking-wide text-accent">
              XJTLU 校内二手电动车 · 实时交易大厅
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              在西浦，安心买卖一辆二手电动车
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              每辆车都附带同类参考价与价格竞争力判断，按校区、牌照和电池类型快速筛选；
              预约由卖家确认后再交换联系方式，在校内地标当面验车交割。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Link href={cta.primary.href} className={buttonVariants({ variant: "primary" })}>
              <PrimaryIcon aria-hidden="true" />
              {cta.primary.label}
            </Link>
            {cta.secondary ? (
              <Link href={cta.secondary.href} className={buttonVariants({ variant: "outline" })}>
                {cta.secondary.label}
              </Link>
            ) : null}
          </div>
        </div>

        <ul className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
          {ASSURANCES.map(({ icon: Icon, label, detail }) => (
            <li key={label} className="flex items-start gap-3">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/8 text-brand">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-sm font-medium text-ink">{label}</span>
                <span className="mt-0.5 block text-xs text-muted">{detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Listing */}
      <section aria-labelledby="market-listing-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="market-listing-heading" className="text-lg font-semibold text-ink">
            {applied.includeReserved ? "在售与已预订车辆" : "在售车辆"}
          </h2>
          {result.totalPages > 0 ? (
            <p className="text-xs text-muted tabular-nums">
              第 {result.page} / {result.totalPages} 页 · 每页 {result.pageSize} 辆
            </p>
          ) : null}
        </div>

        <MarketFilterBar
          key={JSON.stringify(applied)}
          applied={applied}
          availableBrands={result.availableBrands}
          total={result.total}
        />

        {result.items.length > 0 ? (
          <>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((vehicle, index) => (
                <li key={vehicle.id} className="flex">
                  <VehicleCard vehicle={vehicle} priority={index < 4} />
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <MarketPagination applied={applied} totalPages={result.totalPages} />
            </div>
          </>
        ) : (
          <EmptyState
            icon={SearchX}
            title={hasActiveFilters ? "没有符合条件的车辆" : "市场暂时没有在售车辆"}
            description={
              hasActiveFilters
                ? "试试放宽价格区间、切换校区，或勾选「包含已预订车辆」。"
                : "新车上架后会第一时间出现在这里，也可以先看看校园行情。"
            }
            action={
              hasActiveFilters ? (
                <Link href="/" className={buttonVariants({ variant: "primary" })}>
                  重置全部筛选
                </Link>
              ) : (
                <Link href="/market/insights" className={buttonVariants({ variant: "outline" })}>
                  查看校园行情
                </Link>
              )
            }
          />
        )}
      </section>
    </div>
  );
}
