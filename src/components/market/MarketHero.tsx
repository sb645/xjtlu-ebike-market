import type { CampusZone } from "@prisma/client";
import {
  ArrowUpRight,
  LockKeyhole,
  MapPinned,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { MidnightAurora, XjtluCrestLockup } from "@/components/brand/XjtluBrandMarks";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import {
  AnimatedNumber,
  BorderBeam,
  FadeInItem,
  FadeInStagger,
} from "@/components/motion/MotionPrimitives";
import { buttonVariants } from "@/components/ui";
import type { CampusKey } from "@/lib/constants/xjtlu";
import { cn, formatPrice } from "@/lib/utils";

export interface MarketHeroCta {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface MarketHeroCampus {
  zone: CampusZone;
  /** Short row label, e.g. 「文星公寓」. */
  label: string;
  /** Live in-stock listings, or null when telemetry is unavailable. */
  activeSupply: number | null;
}

export interface MarketHeroProps {
  cta: { primary: MarketHeroCta; secondary?: MarketHeroCta };
  /** Campus-wide in-stock count (null shows a dash). */
  liveCount: number | null;
  /** Median agreed price across all completed deals. */
  medianDealPrice: number | null;
  /** All-time completed deals. */
  completedDeals: number | null;
  /** Median days from listing to completed deal. */
  medianDaysToSell: number | null;
  suzhouSupply: number | null;
  taicangSupply: number | null;
  suzhouZones: MarketHeroCampus[];
  activeCampus?: CampusKey;
  activeCampusZone?: CampusZone;
}

const ASSURANCES: ReadonlyArray<{ icon: LucideIcon; label: string; detail: string }> = [
  { icon: ShieldCheck, label: "西浦邮箱实名", detail: "仅限 @xjtlu.edu.cn 师生注册" },
  { icon: LockKeyhole, label: "预约后解锁联系方式", detail: "卖家确认前不公开微信 / 手机" },
  { icon: MapPinned, label: "校区与公寓地标验车", detail: "四大公寓及教学区当面核验" },
];

/** Jade live indicator — the hero's only ambient pulse. */
function LiveDot({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex size-2 shrink-0", className)}>
      <span className="absolute inset-0 rounded-full bg-[#2dd4bf] opacity-70 animate-live-ping motion-reduce:animate-none" />
      <span className="relative inline-flex size-full rounded-full bg-[#2dd4bf]" />
    </span>
  );
}

/**
 * Full-bleed Midnight XJTLU showcase for the market hall. The canvas spans the
 * viewport edge to edge while its content sits on the shared 1440px column, so
 * header, hero, listing and footer read as one grid. Server component: only the
 * stagger and counter are client islands; aurora, lattice and beams are CSS.
 */
export function MarketHero({
  cta,
  liveCount,
  medianDealPrice,
  completedDeals,
  medianDaysToSell,
  suzhouSupply,
  taicangSupply,
  suzhouZones,
  activeCampus,
  activeCampusZone,
}: MarketHeroProps) {
  const PrimaryIcon = cta.primary.icon;
  const SecondaryIcon = cta.secondary?.icon;
  const maxSuzhouSupply = Math.max(1, ...suzhouZones.map((item) => item.activeSupply ?? 0));

  const telemetry: ReadonlyArray<{ label: string; value: string | null; unit?: string }> = [
    { label: "成交中位价", value: medianDealPrice !== null ? formatPrice(medianDealPrice) : null },
    {
      label: "累计成交",
      value: completedDeals !== null ? completedDeals.toLocaleString("zh-CN") : null,
      unit: "笔",
    },
    {
      label: "中位售出周期",
      value: medianDaysToSell !== null ? medianDaysToSell.toFixed(1) : null,
      unit: "天",
    },
  ];

  const campusCards: ReadonlyArray<{
    key: CampusKey;
    label: string;
    href: string;
    supply: number | null;
    active: boolean;
  }> = [
    {
      key: "SUZHOU",
      label: "苏州校区",
      href: "/?campus=SUZHOU",
      supply: suzhouSupply,
      active: activeCampus === "SUZHOU",
    },
    {
      key: "TAICANG",
      label: "太仓校区",
      href: "/?campusZone=TAICANG",
      supply: taicangSupply,
      active: activeCampusZone === "TAICANG" || activeCampus === "TAICANG",
    },
  ];

  return (
    <section
      aria-labelledby="market-hero-heading"
      className="relative isolate overflow-hidden bg-brand text-white"
    >
      <MidnightAurora />

      <div
        className={cn(
          PAGE_CONTAINER,
          "relative grid gap-8 py-8 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:py-14",
        )}
      >
        {/* Left — identity, value prop, CTAs, assurances */}
        <FadeInStagger className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <FadeInItem className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <XjtluCrestLockup className="h-8 sm:h-9" />
          </FadeInItem>

          <FadeInItem>
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] py-1 pr-3.5 pl-2.5 text-xs font-medium text-white/85 backdrop-blur-md">
              <LiveDot />
              <span className="truncate">XJTLU 校内二手电动车 · 实时交易大厅</span>
            </span>
          </FadeInItem>

          <FadeInItem className="space-y-4">
            <h1
              id="market-hero-heading"
              className="text-[32px] leading-[1.12] font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.06]"
            >
              在西浦，
              <span className="xj-gradient-text">安心买卖</span>
              <br />
              一辆二手电动车
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-white/70 sm:text-[15px]">
              {"每辆车都附带同类参考价与价格竞争力判断，按校区、牌照和电池类型快速筛选；" +
                "预约由卖家确认后再交换联系方式，在校内地标当面验车交割。"}
            </p>
          </FadeInItem>

          <FadeInItem className="flex flex-wrap gap-3">
            <Link href={cta.primary.href} className={cn(buttonVariants({ variant: "light", size: "lg" }))}>
              <BorderBeam radius={12} size={70} duration={6} borderWidth={1.5} />
              <PrimaryIcon aria-hidden="true" />
              {cta.primary.label}
            </Link>
            {cta.secondary && SecondaryIcon ? (
              <Link
                href={cta.secondary.href}
                className={cn(buttonVariants({ variant: "glass", size: "lg" }))}
              >
                <SecondaryIcon aria-hidden="true" />
                {cta.secondary.label}
              </Link>
            ) : null}
          </FadeInItem>

          <FadeInItem className="mt-auto">
            <ul className="grid gap-2.5 sm:grid-cols-3">
              {ASSURANCES.map(({ icon: Icon, label, detail }) => (
                <li key={label} className="xj-glass-dark flex items-start gap-3 rounded-2xl px-3.5 py-3">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ce57c1]/35 to-[#6d28d9]/35 text-white ring-1 ring-white/15">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-sm font-medium text-white">{label}</span>
                    <span className="mt-1 block text-xs text-pretty text-white/55">{detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </FadeInItem>
        </FadeInStagger>

        {/* Right — live stock, deal telemetry and per-campus supply, every mark labelled */}
        <FadeInStagger className="grid min-w-0 content-start gap-3 lg:col-span-5" delay={0.16}>
          <FadeInItem className="xj-glass-dark relative overflow-hidden rounded-2xl">
            <BorderBeam radius={16} size={180} duration={12} />

            <div className="px-5 pt-5 pb-4">
              <div className="flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">
                  <LiveDot className="size-1.5" />
                  Live · 实时在售
                </p>
                <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/60">
                  苏州 · 太仓两校区
                </span>
              </div>

              <p className="mt-3 flex items-baseline gap-2">
                {liveCount !== null ? (
                  <AnimatedNumber
                    value={liveCount}
                    className="text-5xl font-semibold tracking-[-0.04em] text-white sm:text-6xl"
                  />
                ) : (
                  <span className="text-4xl font-semibold tracking-[-0.03em] text-white/80">—</span>
                )}
                <span className="text-sm text-white/65">辆校内实车在售</span>
              </p>
            </div>

            <Link
              href="/market/insights"
              className="group block border-t border-white/10 px-5 pt-3 pb-4 transition-colors duration-200 hover:bg-white/[0.045] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
            >
              <span className="flex items-center justify-between gap-3 text-[11px] text-white/50">
                <span className="truncate">校园成交行情 · 全部已成交样本</span>
                <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-white/75 transition-colors group-hover:text-white">
                  查看行情
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </span>
              </span>
              <span className="mt-3 grid grid-cols-3 divide-x divide-white/10">
                {telemetry.map((metric) => (
                  <span key={metric.label} className="min-w-0 px-3 first:pl-0 last:pr-0">
                    <span className="block truncate text-[11px] text-white/55">{metric.label}</span>
                    <span className="mt-1 block truncate text-lg leading-tight font-semibold tracking-[-0.01em] text-white tabular-nums">
                      {metric.value !== null ? (
                        <>
                          {metric.value}
                          {metric.unit ? (
                            <span className="ml-0.5 text-xs font-normal text-white/55">{metric.unit}</span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true" className="text-white/45">
                            —
                          </span>
                          <span className="sr-only">样本不足</span>
                        </>
                      )}
                    </span>
                  </span>
                ))}
              </span>
            </Link>
          </FadeInItem>

          <FadeInItem className="xj-glass-dark rounded-2xl p-3 sm:p-4">
            <div className="flex items-baseline justify-between gap-3 px-2 pt-0.5">
              <p className="text-sm font-medium text-white">两校区 · 宿舍片区直达</p>
              <p className="truncate text-[11px] text-white/50">苏州（四大公寓 + 教学区）· 太仓</p>
            </div>

            {/* 2 primary campuses */}
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {campusCards.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={item.active ? "true" : undefined}
                  className={cn(
                    "group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[13px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white",
                    item.active
                      ? "border-[#2dd4bf]/50 bg-[#0d9488]/20 text-white"
                      : "border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25 hover:bg-white/[0.08]",
                  )}
                >
                  <span className="truncate font-medium">{item.label}</span>
                  <span className="flex shrink-0 items-center gap-1 tabular-nums">
                    {item.supply !== null ? (
                      <span className="text-xs text-white/70">{item.supply} 辆</span>
                    ) : (
                      <span aria-hidden="true" className="text-xs text-white/40">
                        —
                      </span>
                    )}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-3.5 text-white/35 transition-colors group-hover:text-white/80"
                    />
                  </span>
                </Link>
              ))}
            </div>

            {/* Suzhou central campus + 4 surrounding residential dorm complexes */}
            <ul className="mt-2.5 space-y-0.5 border-t border-white/10 pt-2">
              {suzhouZones.map((campus) => {
                const active = campus.zone === activeCampusZone;
                const supply = campus.activeSupply;
                const share = supply ? Math.max(6, Math.round((supply / maxSuzhouSupply) * 100)) : 0;
                return (
                  <li key={campus.zone}>
                    <Link
                      href={`/?campusZone=${campus.zone}`}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "group grid grid-cols-[5.5rem_minmax(0,1fr)_3.75rem] items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white",
                        active
                          ? "bg-[#0d9488]/20 ring-1 ring-[#2dd4bf]/45 ring-inset"
                          : "hover:bg-white/[0.06]",
                      )}
                    >
                      <span className={cn("truncate", active ? "font-medium text-white" : "text-white/85")}>
                        {campus.label}
                      </span>
                      <span aria-hidden="true" className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                        <span
                          className={cn(
                            "absolute inset-y-0 left-0 rounded-full bg-gradient-to-r",
                            active ? "from-[#0d9488] to-[#5eead4]" : "from-[#6d28d9] to-[#ce57c1]",
                          )}
                          style={{ width: `${share}%` }}
                        />
                      </span>
                      <span className="flex items-center justify-end gap-1.5 tabular-nums">
                        {supply !== null ? (
                          <span className="whitespace-nowrap">
                            <span className="font-medium text-white">{supply}</span>
                            <span className="ml-0.5 text-white/50">辆</span>
                          </span>
                        ) : (
                          <span aria-hidden="true" className="text-white/45">
                            —
                          </span>
                        )}
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-white/30 transition-colors group-hover:text-white/80"
                        />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </FadeInItem>
        </FadeInStagger>
      </div>

      {/* Architectural base: the XJTLU tri-tone hairline anchors the full-bleed canvas. */}
      <div aria-hidden="true" className="xj-hairline absolute inset-x-0 bottom-0 h-0.5" />
    </section>
  );
}
