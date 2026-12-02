import type { CampusZone } from "@prisma/client";
import {
  ArrowUpRight,
  ChartLine,
  LockKeyhole,
  MapPinned,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { MidnightAurora, XjtluCrestLockup } from "@/components/brand/XjtluBrandMarks";
import {
  AnimatedNumber,
  BorderBeam,
  FadeInItem,
  FadeInStagger,
} from "@/components/motion/MotionPrimitives";
import { buttonVariants } from "@/components/ui";
import { cn, formatPrice } from "@/lib/utils";

export interface MarketHeroCta {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface MarketHeroCampus {
  zone: CampusZone;
  /** Short capsule label, e.g. 「文星文萃」. */
  label: string;
  /** Live in-stock listings, or null when telemetry is unavailable. */
  activeSupply: number | null;
}

export interface MarketHeroProps {
  cta: { primary: MarketHeroCta; secondary?: MarketHeroCta };
  /** Campus-wide in-stock count (null hides the counter). */
  liveCount: number | null;
  medianDealPrice: number | null;
  completedDeals: number | null;
  campuses: MarketHeroCampus[];
  activeCampus?: CampusZone;
}

const ASSURANCES: ReadonlyArray<{ icon: LucideIcon; label: string; detail: string }> = [
  { icon: ShieldCheck, label: "西浦邮箱实名", detail: "仅限 @xjtlu.edu.cn 师生注册" },
  { icon: LockKeyhole, label: "预约后解锁联系方式", detail: "卖家确认前不公开微信 / 手机" },
  { icon: MapPinned, label: "五区地标线下验车", detail: "5 项交割清单逐项核对" },
];

/**
 * Midnight XJTLU bento showcase for the market hall. Server component: the
 * motion pieces (stagger, counter) are client islands, the aurora / lattice /
 * beams are pure CSS, and every decorative layer is clipped by the card.
 */
export function MarketHero({
  cta,
  liveCount,
  medianDealPrice,
  completedDeals,
  campuses,
  activeCampus,
}: MarketHeroProps) {
  const PrimaryIcon = cta.primary.icon;
  const SecondaryIcon = cta.secondary?.icon;
  const maxSupply = Math.max(1, ...campuses.map((campus) => campus.activeSupply ?? 0));

  return (
    <section
      aria-labelledby="market-hero-heading"
      className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-brand text-white shadow-[0_40px_90px_-48px_rgba(1,5,68,0.9),0_2px_6px_rgba(1,5,68,0.2)]"
    >
      <MidnightAurora />
      <BorderBeam radius={24} size={240} duration={14} />
      <BorderBeam radius={24} size={160} duration={14} delay={7} colorFrom="#2dd4bf" colorTo="#6d28d9" />

      <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
        {/* Left — identity, value prop, CTAs, assurances */}
        <FadeInStagger className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <FadeInItem className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <XjtluCrestLockup className="h-8 sm:h-9" />
          </FadeInItem>

          <FadeInItem>
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] py-1 pr-3.5 pl-2.5 text-xs font-medium text-white/85 backdrop-blur-md">
              <span aria-hidden="true" className="relative inline-flex size-2">
                <span className="absolute inset-0 rounded-full bg-[#2dd4bf] opacity-70 animate-live-ping motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-[#2dd4bf]" />
              </span>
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
              每辆车都附带同类参考价与价格竞争力判断，按校区、牌照和电池类型快速筛选；
              预约由卖家确认后再交换联系方式，在校内地标当面验车交割。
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
                    <span className="mt-1 block text-xs text-white/55">{detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </FadeInItem>
        </FadeInStagger>

        {/* Right — live campus telemetry bento stack */}
        <FadeInStagger className="grid min-w-0 content-start gap-3 lg:col-span-5" delay={0.16}>
          <FadeInItem className="xj-glass-dark relative overflow-hidden rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">
                <span aria-hidden="true" className="relative inline-flex size-1.5">
                  <span className="absolute inset-0 rounded-full bg-[#2dd4bf] opacity-70 animate-live-ping motion-reduce:animate-none" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-[#2dd4bf]" />
                </span>
                Live · 实时在售
              </p>
              <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/60">
                五区汇总
              </span>
            </div>

            <p className="mt-4 flex items-baseline gap-2">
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

            {/* Mini supply bars per campus (decorative; capsules below carry the numbers). */}
            <div aria-hidden="true" className="mt-5 flex h-14 items-end gap-2">
              {campuses.map((campus) => {
                const ratio = campus.activeSupply === null ? 0.12 : campus.activeSupply / maxSupply;
                return (
                  <span
                    key={campus.zone}
                    className="relative flex-1 overflow-hidden rounded-t-md rounded-b-sm bg-white/[0.06]"
                    style={{ height: "100%" }}
                  >
                    <span
                      className={cn(
                        "absolute inset-x-0 bottom-0 rounded-t-md bg-gradient-to-t from-[#6d28d9] via-[#ce57c1] to-[#f0abfc]",
                        campus.zone === activeCampus && "from-[#0d9488] via-[#2dd4bf] to-[#99f6e4]",
                      )}
                      style={{ height: `${Math.max(10, Math.round(ratio * 100))}%` }}
                    />
                  </span>
                );
              })}
            </div>

            <Link
              href="/market/insights"
              className="group mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 transition-colors hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span className="min-w-0">
                <span className="block text-[11px] text-white/55">成交中位价 · 校园行情</span>
                <span className="mt-0.5 block text-lg font-semibold tracking-tight text-white tabular-nums">
                  {medianDealPrice !== null ? formatPrice(medianDealPrice) : "样本积累中"}
                  {completedDeals !== null ? (
                    <span className="ml-2 text-xs font-normal text-white/55">
                      累计成交 {completedDeals.toLocaleString("zh-CN")} 笔
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ChartLine aria-hidden="true" className="size-4" />
              </span>
            </Link>
          </FadeInItem>

          <FadeInItem className="xj-glass-dark rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="text-sm font-medium text-white">5 校区直达</p>
              <p className="text-[11px] text-white/50">按交割校区筛选</p>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {campuses.map((campus) => {
                const active = campus.zone === activeCampus;
                return (
                  <li key={campus.zone}>
                    <Link
                      href={`/?campusZone=${campus.zone}`}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "group inline-flex h-9 items-center gap-2 rounded-full border px-3 text-[13px] transition-[background-color,border-color,transform] duration-200 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                        active
                          ? "border-[#2dd4bf]/60 bg-[#0d9488]/25 text-white"
                          : "border-white/12 bg-white/[0.05] text-white/85 hover:border-white/30 hover:bg-white/[0.1]",
                      )}
                    >
                      <span aria-hidden="true" className="relative inline-flex size-1.5">
                        {campus.activeSupply ? (
                          <span className="absolute inset-0 rounded-full bg-[#2dd4bf] opacity-70 animate-live-ping motion-reduce:animate-none" />
                        ) : null}
                        <span
                          className={cn(
                            "relative inline-flex size-1.5 rounded-full",
                            campus.activeSupply ? "bg-[#2dd4bf]" : "bg-white/30",
                          )}
                        />
                      </span>
                      {campus.label}
                      {campus.activeSupply !== null ? (
                        <span className="text-white/50 tabular-nums">{campus.activeSupply} 辆</span>
                      ) : null}
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5 text-white/35 transition-colors group-hover:text-white/80"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </FadeInItem>
        </FadeInStagger>
      </div>
    </section>
  );
}
