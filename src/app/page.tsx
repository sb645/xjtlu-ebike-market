import type { ActiveRole, CampusZone } from "@prisma/client";
import {
  ArrowRight,
  ChartLine,
  LayoutDashboard,
  SearchX,
  Store,
} from "lucide-react";
import Link from "next/link";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { MarketFilterBar, MarketPagination } from "@/components/market/MarketFilterBar";
import {
  MarketHero,
  type MarketHeroCampus,
  type MarketHeroCta,
} from "@/components/market/MarketHero";
import { VehicleCard } from "@/components/market/VehicleCard";
import { MotionSection } from "@/components/motion/MotionPrimitives";
import { buttonVariants, EmptyState } from "@/components/ui";
import { getSessionContext } from "@/lib/auth/session";
import {
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
} from "@/lib/constants/xjtlu";
import { cn } from "@/lib/utils";
import {
  getPublicMarketInsights,
  listMarketVehicles,
  parseMarketSearchParams,
} from "@/server/services/market.service";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function heroCtas(role: ActiveRole | null): { primary: MarketHeroCta; secondary?: MarketHeroCta } {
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
  const [result, insights] = await Promise.all([
    listMarketVehicles(filters, session),
    // Hero telemetry is decorative: a failure must never take the market hall down.
    getPublicMarketInsights().catch((error: unknown) => {
      console.error("[market] hero telemetry unavailable", error);
      return null;
    }),
  ]);
  const applied = result.appliedFilters;
  const cta = heroCtas(session?.activeRole ?? null);

  const hasActiveFilters = Boolean(
    applied.q ||
      applied.brand ||
      applied.campus ||
      applied.campusZone ||
      applied.licenseType ||
      applied.batteryType ||
      applied.minPrice !== undefined ||
      applied.maxPrice !== undefined ||
      applied.includeReserved,
  );

  const supplyByZone = new Map(
    (insights?.campusSupplyDemand ?? []).map((item) => [item.campusZone, item.activeSupply]),
  );
  const suzhouZones: MarketHeroCampus[] = CAMPUS_ZONES_BY_CAMPUS.SUZHOU.map((zone: CampusZone) => ({
    zone,
    label: CAMPUS_ZONE_LABELS[zone],
    activeSupply: insights ? (supplyByZone.get(zone) ?? 0) : null,
  }));
  const suzhouSupply = insights
    ? suzhouZones.reduce((sum, item) => sum + (item.activeSupply ?? 0), 0)
    : null;
  const taicangSupply = insights ? (supplyByZone.get("TAICANG") ?? 0) : null;
  const liveCount = insights?.headline.activeListings ?? (hasActiveFilters ? null : result.total);

  return (
    <>
      {/* Full-bleed Midnight canvas; its content aligns to the shared 1440px column. */}
      <MarketHero
        cta={cta}
        liveCount={liveCount}
        medianDealPrice={insights?.headline.medianDealPrice ?? null}
        completedDeals={insights?.headline.completedDeals ?? null}
        medianDaysToSell={insights?.headline.medianDaysToSell ?? null}
        suzhouSupply={suzhouSupply}
        taicangSupply={taicangSupply}
        suzhouZones={suzhouZones}
        activeCampus={applied.campus}
        activeCampusZone={applied.campusZone}
      />

      {/* Listing */}
      <div className={cn(PAGE_CONTAINER, "pt-10 pb-8 sm:pt-12")}>
        <section aria-labelledby="market-listing-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
                <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
                Live Market · 实时挂牌
              </p>
              <h2
                id="market-listing-heading"
                className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[28px]"
              >
                {applied.includeReserved ? "在售与已预订车辆" : "在售车辆"}
              </h2>
            </div>
            {result.totalPages > 0 ? (
              <p className="rounded-full border border-border/80 bg-white/70 px-3 py-1 text-xs text-muted tabular-nums shadow-[0_1px_2px_rgba(1,5,68,0.04)]">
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
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {result.items.map((vehicle, index) => (
                  <MotionSection
                    key={vehicle.id}
                    as="li"
                    className="flex"
                    trigger={index < 4 ? "mount" : "inView"}
                    delay={(index % 4) * 0.05}
                    y={16}
                  >
                    <VehicleCard vehicle={vehicle} priority={index < 4} />
                  </MotionSection>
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
                  ? "试试放宽价格区间、切换校区，或打开「包含已预订车辆」。"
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
    </>
  );
}
