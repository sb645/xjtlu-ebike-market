"use client";

import type { ReservationStatus } from "@prisma/client";
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CarFront,
  ChartLine,
  CircleCheck,
  CircleX,
  Eye,
  EyeOff,
  Heart,
  Inbox,
  LayoutDashboard,
  LockKeyhole,
  MapPin,
  MessageCircle,
  MessageSquareText,
  PencilLine,
  Phone,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  TriangleAlert,
  UnlockKeyhole,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type KeyboardEvent } from "react";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { VehiclePhotoPlaceholder } from "@/components/market/VehicleCard";
import {
  AnimatedNumber,
  FadeInItem,
  FadeInStagger,
  MotionSection,
  Reveal,
  SlidingTabPill,
  SpotlightCard,
} from "@/components/motion/MotionPrimitives";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldError,
  focusRingClass,
  ModerationStatusBadge,
  ReservationStatusBadge,
  VehicleStatusBadge,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { CAMPUS_ZONE_FULL_LABELS } from "@/lib/constants/xjtlu";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type {
  ReservationItemDto,
  SellerVehicleItemDto,
  SellerWorkspaceDto,
} from "@/types/transaction";

interface ActionError {
  message: string;
  conflict: boolean;
}

function toActionError(error: unknown, fallback: string): ActionError {
  if (error instanceof ApiClientError) {
    return { message: error.message, conflict: error.status === 409 };
  }
  return { message: fallback, conflict: false };
}

function ErrorBanner({ error }: { error: ActionError }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2 text-xs leading-relaxed text-danger"
    >
      <CircleX aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <div>
        {error.conflict ? <p className="font-semibold">操作冲突（409）</p> : null}
        <p>{error.message}</p>
        {error.conflict ? (
          <p className="text-danger/80">数据可能已被其他操作更新，页面已自动刷新为最新状态。</p>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             Role boundary card                             */
/* -------------------------------------------------------------------------- */

export interface SellerRoleBoundaryProps {
  activeRole: "BUYER" | "ADMIN";
  isSeller: boolean;
  isAdmin: boolean;
}

/** Shown on seller-only pages when the session is not in the seller perspective. */
export function SellerRoleBoundary({ activeRole, isSeller, isAdmin }: SellerRoleBoundaryProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const adminView = isAdmin || activeRole === "ADMIN";

  async function switchToSeller() {
    setPending(true);
    setError(null);
    try {
      await apiFetch<{ activeRole: "BUYER" | "SELLER" }>("/api/v1/auth/switch-role", {
        method: "POST",
        body: { targetRole: "SELLER" },
      });
      router.refresh();
    } catch (err) {
      setError(toActionError(err, "身份切换失败，请稍后重试").message);
    } finally {
      setPending(false);
    }
  }

  return (
    <MotionSection as="div" trigger="mount" className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Card className="relative overflow-hidden">
        <div aria-hidden="true" className="xj-hairline h-0.5 w-full" />
        <CardHeader className="gap-3 pt-6">
          <span
            aria-hidden="true"
            className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-warning/15 to-orchid/10 text-warning ring-1 ring-warning/20"
          >
            {adminView ? <ShieldCheck className="size-5" /> : <TriangleAlert className="size-5" />}
          </span>
          <div className="space-y-1">
            <CardTitle className="text-lg">
              {adminView ? "当前为管理员视角" : "当前为买家视角"}
            </CardTitle>
            <CardDescription>
              卖家工作台仅对卖家视角开放。买卖身份严格分离，避免在同一会话中预约自己的车辆。
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {adminView ? (
            <>
              <p className="text-sm text-muted">管理员账号不参与交易，可在数据大盘中核查定价与车辆。</p>
              <Link
                href="/admin/dashboard"
                className={cn(buttonVariants({ variant: "primary" }), "w-full sm:w-auto")}
              >
                <LayoutDashboard aria-hidden="true" />
                前往数据大盘
              </Link>
            </>
          ) : isSeller ? (
            <>
              <Button
                className="w-full sm:w-auto"
                onClick={switchToSeller}
                loading={pending}
                loadingText="切换中…"
              >
                <ArrowLeftRight aria-hidden="true" />
                切换为卖家视角
              </Button>
              {error ? <FieldError message={error} /> : null}
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                你还没有开通卖家身份。开通后即可发布闲置电动车、管理收到的预约。
              </p>
              <Link
                href="/profile?activateSeller=1"
                className={cn(buttonVariants({ variant: "primary" }), "w-full sm:w-auto")}
              >
                <BadgeCheck aria-hidden="true" />
                前往个人中心一键开通卖家身份
              </Link>
            </>
          )}
          <Link href="/" className="inline-flex items-center gap-1 text-sm text-iris hover:text-brand hover:underline">
            返回市场大厅
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </CardContent>
      </Card>
    </MotionSection>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Workbench                                  */
/* -------------------------------------------------------------------------- */

type TabKey = "reservations" | "vehicles";
type FilterKey = "ALL" | "PENDING" | "ACCEPTED" | "HISTORY";

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string; statuses: ReservationStatus[] | null }> = [
  { key: "ALL", label: "全部", statuses: null },
  { key: "PENDING", label: "待处理", statuses: ["PENDING"] },
  { key: "ACCEPTED", label: "已锁定", statuses: ["ACCEPTED"] },
  { key: "HISTORY", label: "已成交/历史", statuses: ["COMPLETED", "REJECTED", "CANCELLED", "EXPIRED"] },
];

export function SellerWorkbenchClient({ workspace }: { workspace: SellerWorkspaceDto }) {
  const tabsId = useId();
  const { summary, vehicles, reservations } = workspace;
  const [tab, setTab] = useState<TabKey>(
    summary.pendingReservationCount > 0 ? "reservations" : "vehicles",
  );
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [panelTouched, setPanelTouched] = useState(false);

  function selectTab(next: TabKey) {
    setTab(next);
    setPanelTouched(true);
  }

  const countFor = (key: FilterKey) => {
    const statuses = FILTERS.find((f) => f.key === key)?.statuses;
    return statuses ? reservations.filter((r) => statuses.includes(r.status)).length : reservations.length;
  };
  const activeStatuses = FILTERS.find((f) => f.key === filter)?.statuses ?? null;
  const visibleReservations = activeStatuses
    ? reservations.filter((r) => activeStatuses.includes(r.status))
    : reservations;

  const kpis: ReadonlyArray<{ label: string; value: number; hint: string; icon: LucideIcon; tone?: "warning" | "accent" }> = [
    { label: "在售中", value: summary.availableCount, hint: "买家可见并可预约", icon: Store, tone: "accent" },
    { label: "已预订", value: summary.reservedCount, hint: "已接受预约，车辆锁定", icon: LockKeyhole },
    { label: "已成交", value: summary.soldCount, hint: "累计线下完成交割", icon: CircleCheck },
    { label: "待核查", value: summary.pendingReviewCount, hint: "定价异常，等待管理员", icon: TriangleAlert, tone: summary.pendingReviewCount > 0 ? "warning" : undefined },
    { label: "待处理预约", value: summary.pendingReservationCount, hint: "48 小时内未处理将失效", icon: Inbox, tone: summary.pendingReservationCount > 0 ? "warning" : undefined },
  ];

  const tabs: ReadonlyArray<{ key: TabKey; label: string; count: number; highlight: boolean }> = [
    { key: "reservations", label: "收到的预约", count: summary.pendingReservationCount, highlight: summary.pendingReservationCount > 0 },
    { key: "vehicles", label: "我的车辆", count: vehicles.length, highlight: false },
  ];

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next: TabKey = tab === "reservations" ? "vehicles" : "reservations";
    selectTab(next);
    document.getElementById(`${tabsId}-tab-${next}`)?.focus();
  }

  return (
    <div className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}>
      <MotionSection as="div" trigger="mount" className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            Seller Workspace · 卖家视角
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">卖家工作台</h1>
          <p className="text-sm text-muted">处理买家预约、管理在售车辆；接受预约后才会向买家解锁你的联系方式。</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/seller/dashboard" className={buttonVariants({ variant: "outline" })}>
            <ChartLine aria-hidden="true" />
            经营数据看板
          </Link>
          <Link href="/seller/new" className={buttonVariants({ variant: "primary" })}>
            <Plus aria-hidden="true" />
            发布闲置电动车
          </Link>
        </div>
      </MotionSection>

      <FadeInStagger
        as="ul"
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
        aria-label="车辆与预约概览"
      >
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <FadeInItem as="li" key={kpi.label} className="flex">
              <SpotlightCard className="flex w-full">
                <Card className="h-full w-full px-4 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted">{kpi.label}</p>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-flex size-7 items-center justify-center rounded-lg ring-1",
                        kpi.tone === "warning"
                          ? "bg-warning/10 text-warning ring-warning/15"
                          : kpi.tone === "accent"
                            ? "bg-accent/10 text-accent-strong ring-accent/15"
                            : "bg-iris/[0.07] text-iris ring-iris/10",
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                  </div>
                  <AnimatedNumber
                    value={kpi.value}
                    className={cn(
                      "mt-2 block text-[28px] leading-none font-semibold tracking-[-0.03em] text-brand sm:text-[32px]",
                      kpi.tone === "warning" && "text-warning",
                      kpi.tone === "accent" && "text-accent-strong",
                    )}
                  />
                  <p className="mt-2 text-xs text-muted">{kpi.hint}</p>
                </Card>
              </SpotlightCard>
            </FadeInItem>
          );
        })}
      </FadeInStagger>

      <div
        role="tablist"
        aria-label="卖家工作台"
        className="relative isolate inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-border/80 bg-white/70 p-1 shadow-[0_1px_2px_rgba(1,5,68,0.04)] backdrop-blur"
      >
        {tabs.map((t) => {
          const selected = tab === t.key;
          return (
            <button
              key={t.key}
              id={`${tabsId}-tab-${t.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${tabsId}-panel-${t.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(t.key)}
              onKeyDown={onTabKeyDown}
              className={cn(
                "relative inline-flex h-10 shrink-0 items-center rounded-xl px-4 text-sm font-medium transition-colors duration-200",
                focusRingClass,
                selected ? "text-brand" : "text-muted hover:text-ink",
              )}
            >
              {selected ? (
                <SlidingTabPill
                  layoutId={`${tabsId}-tab-pill`}
                  radius={12}
                  className="z-0 bg-white shadow-[0_1px_2px_rgba(1,5,68,0.1),0_8px_20px_-10px_rgba(109,40,217,0.5)] ring-1 ring-border/80"
                />
              ) : null}
              <span className="relative z-10 inline-flex items-center gap-2">
                {t.key === "reservations" ? (
                  <CalendarClock aria-hidden="true" className="size-4" />
                ) : (
                  <CarFront aria-hidden="true" className="size-4" />
                )}
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    t.highlight
                      ? "bg-warning/10 text-warning ring-1 ring-warning/25"
                      : selected
                        ? "bg-iris/[0.08] text-iris"
                        : "bg-canvas text-muted",
                  )}
                >
                  {t.count}
                  {t.key === "reservations" ? <span className="sr-only"> 条待处理</span> : null}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {tab === "reservations" ? (
        <section
          id={`${tabsId}-panel-reservations`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-reservations`}
          className="space-y-4"
        >
          <div
            className="relative isolate inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-border/80 bg-white/60 p-1"
            role="group"
            aria-label="按状态筛选"
          >
            {FILTERS.map((f) => {
              const pressed = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => {
                    setFilter(f.key);
                    setPanelTouched(true);
                  }}
                  className={cn(
                    "relative inline-flex h-8 items-center rounded-xl px-3 text-xs font-medium transition-colors duration-200",
                    focusRingClass,
                    pressed ? "text-white" : "text-muted hover:text-ink",
                  )}
                >
                  {pressed ? (
                    <SlidingTabPill
                      layoutId={`${tabsId}-filter-pill`}
                      radius={12}
                      className="z-0 bg-[linear-gradient(180deg,#121a78,#010544)] shadow-[0_6px_14px_-8px_rgba(1,5,68,0.8)]"
                    />
                  ) : null}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {f.label}
                    <span className={cn("tabular-nums", pressed ? "text-white/70" : "text-muted/80")}>
                      {countFor(f.key)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <Reveal key={`reservations-${filter}`} active={panelTouched}>
            {reservations.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title="还没有收到预约"
                description="买家在车辆详情页发起预约后会出现在这里。完善车况描述与清晰照片能提高预约率。"
                action={
                  <Link href="/seller/new" className={buttonVariants({ variant: "outline" })}>
                    再发布一辆
                  </Link>
                }
              />
            ) : visibleReservations.length === 0 ? (
              <EmptyState size="compact" title="该状态下暂无预约" description="切换其他筛选条件查看。" />
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {visibleReservations.map((r) => (
                  <li key={r.id}>
                    <SellerReservationCard reservation={r} />
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
        </section>
      ) : (
        <section
          id={`${tabsId}-panel-vehicles`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-vehicles`}
        >
          <Reveal active={panelTouched}>
            {vehicles.length === 0 ? (
              <EmptyState
                icon={CarFront}
                title="还没有发布车辆"
                description="上传实拍照片并填写车况，系统会根据同类成交数据给出定价建议。"
                action={
                  <Link href="/seller/new" className={buttonVariants({ variant: "primary" })}>
                    <Plus aria-hidden="true" />
                    发布闲置电动车
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {vehicles.map((v) => (
                  <li key={v.id}>
                    <SellerVehicleRow vehicle={v} />
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                         Seller reservation card                            */
/* -------------------------------------------------------------------------- */

function SellerReservationCard({ reservation: r }: { reservation: ReservationItemDto }) {
  const router = useRouter();
  const [pending, setPending] = useState<"accept" | "reject" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const contact = r.status === "ACCEPTED" ? r.counterparty.unlockedContact : null;

  async function run(action: "accept" | "reject" | "cancel", successText: string) {
    setPending(action);
    setError(null);
    setNotice(null);
    try {
      await apiFetch<ReservationItemDto>(`/api/v1/reservations/${r.id}/${action}`, { method: "POST" });
      setNotice(successText);
      setConfirmCancel(false);
    } catch (err) {
      setError(toActionError(err, "操作失败，请稍后重试"));
    } finally {
      setPending(null);
      router.refresh();
    }
  }

  return (
    <Card className="h-full transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(1,5,68,0.05),0_20px_44px_-26px_rgba(109,40,217,0.45)]">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[conic-gradient(from_200deg,#010544,#6d28d9,#ce57c1,#0d9488,#010544)] p-[1.5px]"
          >
            <span className="inline-flex size-full items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
              {r.counterparty.name.trim().charAt(0) || "买"}
            </span>
          </span>
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="font-semibold text-ink">{r.counterparty.name}</span>
              {r.counterparty.studentVerified ? (
                <Badge variant="accent">
                  <ShieldCheck aria-hidden="true" />
                  西浦认证
                </Badge>
              ) : (
                <Badge variant="neutral">未认证</Badge>
              )}
            </p>
            <p className="text-xs text-muted">常用区域 · {CAMPUS_ZONE_FULL_LABELS[r.counterparty.campusZone]}</p>
          </div>
        </div>
        <ReservationStatusBadge status={r.status} />
      </div>

      <div className="space-y-3 px-4 pt-3 pb-4">
        <Link
          href={`/vehicles/${r.vehicle.id}`}
          className={cn(
            "group flex items-center gap-3 rounded-xl border border-border/80 bg-canvas/60 p-2 transition-colors hover:border-iris/30 hover:bg-white",
            focusRingClass,
          )}
        >
          <span className="aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-lg bg-canvas">
            {r.vehicle.coverImage ? (
              <img
                src={r.vehicle.coverImage}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
              />
            ) : (
              <VehiclePhotoPlaceholder className="size-full [&_svg]:size-6" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-1 text-sm font-medium text-ink">{r.vehicle.title}</span>
            <span className="text-xs text-muted tabular-nums">
              挂牌 {formatPrice(r.vehicle.askingPrice)}
              {r.agreedPrice !== null ? ` · 成交 ${formatPrice(r.agreedPrice)}` : null}
            </span>
          </span>
          <VehicleStatusBadge status={r.vehicle.status} />
        </Link>

        <dl className="grid gap-1.5 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-1.5">
            <dt className="flex shrink-0 items-center gap-1 text-muted">
              <CalendarClock aria-hidden="true" className="size-3.5" />
              看车时间
            </dt>
            <dd className="text-ink tabular-nums">{formatDateTimeShanghai(r.scheduledAt)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="flex shrink-0 items-center gap-1 text-muted">
              <MapPin aria-hidden="true" className="size-3.5" />
              地标
            </dt>
            <dd className="truncate text-ink">{r.pickupLandmark}</dd>
          </div>
          <div className="flex items-start gap-1.5 sm:col-span-2">
            <dt className="flex shrink-0 items-center gap-1 text-muted">
              <MessageSquareText aria-hidden="true" className="size-3.5" />
              买家留言
            </dt>
            <dd className="break-words text-ink">{r.buyerNote || <span className="text-muted">（未留言）</span>}</dd>
          </div>
        </dl>

        {r.status === "PENDING" ? (
          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-muted">
              接受后将<strong className="font-medium text-ink">锁定车辆</strong>
              、自动拒绝该车其他待处理预约，并向双方解锁微信 / 手机。请于{" "}
              <span className="text-warning tabular-nums">{formatDateTimeShanghai(r.expiresAt)}</span> 前处理。
            </p>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={() => run("accept", "已接受预约，车辆已锁定并解锁双方联系方式")}
                loading={pending === "accept"}
                disabled={pending !== null}
              >
                <CircleCheck aria-hidden="true" />
                接受预约并锁车
              </Button>
              <Button
                variant="outline"
                onClick={() => run("reject", "已拒绝该预约")}
                loading={pending === "reject"}
                disabled={pending !== null}
              >
                拒绝
              </Button>
            </div>
          </div>
        ) : null}

        {contact ? (
          <div className="space-y-1.5 rounded-xl border border-accent/25 bg-gradient-to-br from-accent/[0.08] to-[#2dd4bf]/[0.05] p-3">
            <p className="flex items-center gap-1 text-xs font-medium text-accent-strong">
              <UnlockKeyhole aria-hidden="true" className="size-3.5" />
              买家联系方式已解锁 · 锁定至{" "}
              <span className="tabular-nums">{formatDateTimeShanghai(r.expiresAt)}</span>
            </p>
            <dl className="grid gap-1 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-1.5">
                <dt className="flex items-center gap-1 text-muted">
                  <MessageCircle aria-hidden="true" className="size-3.5" />
                  微信
                </dt>
                <dd className="font-medium text-ink select-all">{contact.wechat ?? "未填写"}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <dt className="flex items-center gap-1 text-muted">
                  <Phone aria-hidden="true" className="size-3.5" />
                  手机
                </dt>
                <dd className="font-medium text-ink tabular-nums select-all">{contact.phone ?? "未填写"}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted">线下验车后由买家在其工作台确认成交。</p>
          </div>
        ) : r.status !== "PENDING" ? (
          <p className="flex items-start gap-1.5 rounded-xl border border-dashed border-iris/20 bg-iris/[0.03] px-3 py-2 text-xs text-muted">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-iris" />
            {r.status === "COMPLETED" ? "交易已完成，联系方式已重新隐藏。" : "预约已结束，联系方式保持隐藏。"}
          </p>
        ) : null}

        {r.status === "ACCEPTED" ? (
          <div className="flex justify-end gap-2">
            {confirmCancel ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)} disabled={pending !== null}>
                  暂不取消
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => run("cancel", "已取消预订，车辆重新上架为在售中")}
                  loading={pending === "cancel"}
                  disabled={pending !== null}
                >
                  确认取消并释放
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setConfirmCancel(true)} disabled={pending !== null}>
                取消预订并释放车辆
              </Button>
            )}
          </div>
        ) : null}

        {error ? <ErrorBanner error={error} /> : null}
        {notice ? (
          <p role="status" className="flex items-center gap-1.5 text-xs text-accent-strong">
            <CircleCheck aria-hidden="true" className="size-3.5" />
            {notice}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Seller vehicle row                            */
/* -------------------------------------------------------------------------- */

function SellerVehicleRow({ vehicle: v }: { vehicle: SellerVehicleItemDto }) {
  const router = useRouter();
  const [pending, setPending] = useState<"shelf" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<ActionError | null>(null);

  const locked = v.status === "RESERVED" || v.status === "SOLD";
  const lockedHint = v.status === "SOLD" ? "已成交车辆不可修改" : "已被预订锁定，取消预订后才可修改";
  const coverImage = v.coverImage || v.images[0] || "";

  async function toggleShelf() {
    const target = v.status === "AVAILABLE" ? "OFF_SHELF" : "AVAILABLE";
    setPending("shelf");
    setError(null);
    try {
      await apiFetch<SellerVehicleItemDto>(`/api/v1/vehicles/${v.id}`, {
        method: "PATCH",
        body: { status: target },
      });
    } catch (err) {
      setError(toActionError(err, "上下架操作失败，请稍后重试"));
    } finally {
      setPending(null);
      router.refresh();
    }
  }

  async function remove() {
    setPending("delete");
    setError(null);
    try {
      await apiFetch<{ id: string; deleted: true }>(`/api/v1/vehicles/${v.id}`, { method: "DELETE" });
      setConfirmDelete(false);
    } catch (err) {
      setError(toActionError(err, "删除失败，请稍后重试"));
    } finally {
      setPending(null);
      router.refresh();
    }
  }

  return (
    <Card className="overflow-hidden transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(1,5,68,0.05),0_20px_44px_-28px_rgba(109,40,217,0.45)]">
      <div className="flex flex-col gap-4 p-4 sm:flex-row">
        <Link
          href={`/vehicles/${v.id}`}
          className={cn(
            "group relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-canvas sm:w-44",
            focusRingClass,
          )}
        >
          {coverImage ? (
            <img
              src={coverImage}
              alt={`${v.brand} ${v.model} 封面`}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <VehiclePhotoPlaceholder className="size-full" />
          )}
        </Link>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <VehicleStatusBadge status={v.status} />
            {v.moderationStatus !== "APPROVED" ? (
              <ModerationStatusBadge status={v.moderationStatus} />
            ) : null}
          </div>
          <Link
            href={`/vehicles/${v.id}`}
            className="line-clamp-2 rounded text-base leading-snug font-semibold tracking-[-0.01em] text-ink hover:text-iris"
          >
            {v.title}
          </Link>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
            <span className="text-xl font-semibold tracking-[-0.02em] text-brand tabular-nums">{formatPrice(v.askingPrice)}</span>
            <span className="text-xs line-through tabular-nums">{formatPrice(v.originalPrice)}</span>
            <span className="text-xs">
              {v.brand} {v.model} · 车龄 <span className="tabular-nums">{v.ageMonths}</span> 个月
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Eye aria-hidden="true" className="size-3.5" />
              {v.viewCount} 浏览
            </span>
            <span className="inline-flex items-center gap-1">
              <Heart aria-hidden="true" className="size-3.5" />
              {v.favoriteCount} 收藏
            </span>
            <span className={cn("inline-flex items-center gap-1", v.pendingReservationCount > 0 && "font-medium text-warning")}>
              <Inbox aria-hidden="true" className="size-3.5" />
              {v.pendingReservationCount} 待处理预约
            </span>
            <span>更新于 {formatDateTimeShanghai(v.updatedAt)}</span>
          </p>

          {v.moderationStatus === "PENDING_REVIEW" || v.moderationStatus === "REJECTED" ? (
            <div
              className={cn(
                "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed",
                v.moderationStatus === "REJECTED"
                  ? "border-danger/20 bg-danger/8 text-danger"
                  : "border-warning/25 bg-warning/8 text-warning",
              )}
            >
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>
                {v.moderationStatus === "REJECTED" ? "已被管理员驳回：" : "定价待核查："}
                {v.anomalyReason ?? "挂牌价明显偏离同类参考区间，核查通过前不在市场大厅展示。"}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-row flex-wrap items-start gap-2 sm:w-36 sm:flex-col sm:items-stretch">
          {locked ? (
            <span
              aria-disabled="true"
              title={lockedHint}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}
            >
              <PencilLine aria-hidden="true" />
              编辑
            </span>
          ) : (
            <Link href={`/seller/${v.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <PencilLine aria-hidden="true" />
              编辑
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleShelf}
            disabled={locked || pending !== null}
            loading={pending === "shelf"}
            title={locked ? lockedHint : undefined}
          >
            {v.status === "OFF_SHELF" ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
            {v.status === "OFF_SHELF" ? "重新上架" : "下架"}
          </Button>
          {confirmDelete ? (
            <>
              <Button
                variant="danger"
                size="sm"
                onClick={remove}
                loading={pending === "delete"}
                disabled={pending !== null}
              >
                <Trash2 aria-hidden="true" />
                确认删除
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={pending !== null}>
                取消
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="text-danger hover:bg-danger/8 hover:text-danger"
              onClick={() => setConfirmDelete(true)}
              disabled={locked || pending !== null}
              title={locked ? lockedHint : undefined}
            >
              <Trash2 aria-hidden="true" />
              删除
            </Button>
          )}
          {locked ? <p className="text-[11px] leading-snug text-muted sm:text-center">{lockedHint}</p> : null}
        </div>
      </div>
      {error ? (
        <div className="px-4 pb-4">
          <ErrorBanner error={error} />
        </div>
      ) : null}
      {confirmDelete ? (
        <p role="status" className="px-4 pb-4 text-xs text-danger">
          删除后车辆将从市场与你的工作台移除，且不可恢复。
        </p>
      ) : null}
    </Card>
  );
}
