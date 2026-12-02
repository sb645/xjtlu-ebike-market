"use client";

import type { ReservationStatus } from "@prisma/client";
import {
  ArrowLeftRight,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  CircleX,
  Handshake,
  Heart,
  HeartOff,
  LayoutDashboard,
  LockKeyhole,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  ShieldCheck,
  ShoppingBag,
  TriangleAlert,
  UnlockKeyhole,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { PAGE_CONTAINER } from "@/components/layout/page-container";
import { VehicleCard, VehiclePhotoPlaceholder } from "@/components/market/VehicleCard";
import {
  MotionSection,
  Reveal,
  SlidingTabPill,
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
  Input,
  Label,
  ReservationStatusBadge,
  VehicleStatusBadge,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { CAMPUS_ZONE_FULL_LABELS } from "@/lib/constants/xjtlu";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type {
  BuyerWorkspaceDto,
  FavoriteToggleResultDto,
  ReservationItemDto,
} from "@/types/transaction";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    return error.status === 409 ? `操作冲突：${error.message}` : error.message;
  }
  return fallback;
}

/* -------------------------------------------------------------------------- */
/*                             Role boundary card                             */
/* -------------------------------------------------------------------------- */

export interface BuyerRoleBoundaryProps {
  activeRole: "SELLER" | "ADMIN";
  /** Whether a one-click switch to the buyer perspective is allowed. */
  canSwitchToBuyer: boolean;
}

/** Shown on `/reservations` when the session is not in the buyer perspective. */
export function BuyerRoleBoundary({ activeRole, canSwitchToBuyer }: BuyerRoleBoundaryProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = activeRole === "ADMIN";

  async function switchToBuyer() {
    setPending(true);
    setError(null);
    try {
      await apiFetch<{ activeRole: "BUYER" | "SELLER" }>("/api/v1/auth/switch-role", {
        method: "POST",
        body: { targetRole: "BUYER" },
      });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "身份切换失败，请稍后重试"));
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
            {isAdmin ? <ShieldCheck className="size-5" /> : <TriangleAlert className="size-5" />}
          </span>
          <div className="space-y-1">
            <CardTitle className="text-lg">
              {isAdmin ? "当前为管理员视角" : "当前为卖家视角"}
            </CardTitle>
            <CardDescription>
              「我的预约与收藏」仅对买家视角开放。买卖身份严格分离，避免在同一会话中误操作自己的车辆。
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {isAdmin ? (
            <>
              <p className="text-sm text-muted">管理员账号不参与交易，可在数据大盘中查看全站预约与成交情况。</p>
              <Link
                href="/admin/dashboard"
                className={cn(buttonVariants({ variant: "primary" }), "w-full sm:w-auto")}
              >
                <LayoutDashboard aria-hidden="true" />
                前往数据大盘
              </Link>
            </>
          ) : canSwitchToBuyer ? (
            <>
              <Button
                className="w-full sm:w-auto"
                onClick={switchToBuyer}
                loading={pending}
                loadingText="切换中…"
              >
                <ArrowLeftRight aria-hidden="true" />
                切换为买家视角
              </Button>
              {error ? <FieldError message={error} /> : null}
            </>
          ) : (
            <p className="text-sm text-muted">
              当前账号暂未开通买家能力，请前往
              <Link href="/profile" className="mx-0.5 font-medium text-iris hover:text-brand hover:underline">
                个人中心
              </Link>
              查看身份权限。
            </p>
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
/*                                  Workspace                                 */
/* -------------------------------------------------------------------------- */

type TabKey = "reservations" | "favorites";
type FilterKey = "ALL" | "ACTIVE" | "COMPLETED" | "CLOSED";

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string; statuses: ReservationStatus[] | null }> = [
  { key: "ALL", label: "全部", statuses: null },
  { key: "ACTIVE", label: "进行中", statuses: ["PENDING", "ACCEPTED"] },
  { key: "COMPLETED", label: "已完成", statuses: ["COMPLETED"] },
  { key: "CLOSED", label: "已结束", statuses: ["REJECTED", "CANCELLED", "EXPIRED"] },
];

export function BuyerWorkspaceClient({ workspace }: { workspace: BuyerWorkspaceDto }) {
  const tabsId = useId();
  const [tab, setTab] = useState<TabKey>("reservations");
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [removedFavorites, setRemovedFavorites] = useState<ReadonlySet<string>>(new Set());
  const [panelTouched, setPanelTouched] = useState(false);

  function selectTab(next: TabKey) {
    setTab(next);
    setPanelTouched(true);
  }

  const { reservations } = workspace;
  const favorites = workspace.favorites.filter((v) => !removedFavorites.has(v.id));

  const countFor = (key: FilterKey) => {
    const statuses = FILTERS.find((f) => f.key === key)?.statuses;
    return statuses ? reservations.filter((r) => statuses.includes(r.status)).length : reservations.length;
  };
  const activeStatuses = FILTERS.find((f) => f.key === filter)?.statuses ?? null;
  const visibleReservations = activeStatuses
    ? reservations.filter((r) => activeStatuses.includes(r.status))
    : reservations;

  const tabs: ReadonlyArray<{ key: TabKey; label: string; count: number; icon: typeof Heart }> = [
    { key: "reservations", label: "我的预约", count: reservations.length, icon: CalendarCheck },
    { key: "favorites", label: "我的收藏", count: favorites.length, icon: Heart },
  ];

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next: TabKey = tab === "reservations" ? "favorites" : "reservations";
    selectTab(next);
    document.getElementById(`${tabsId}-tab-${next}`)?.focus();
  }

  return (
    <div className={cn(PAGE_CONTAINER, "space-y-6 py-6 sm:py-8")}>
      <MotionSection as="div" trigger="mount" className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
            <span aria-hidden="true" className="h-px w-6 bg-gradient-to-r from-orchid to-iris" />
            Buyer Workspace · 买家视角
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[32px]">我的预约与收藏</h1>
          <p className="text-sm text-muted">
            跟踪看车预约进度；卖家接受后解锁双方联系方式，线下验车后在此确认成交。
          </p>
        </div>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          <ShoppingBag aria-hidden="true" />
          继续逛市场
        </Link>
      </MotionSection>

      <div
        role="tablist"
        aria-label="买家工作区"
        className="relative isolate inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-border/80 bg-white/70 p-1 shadow-[0_1px_2px_rgba(1,5,68,0.04)] backdrop-blur"
      >
        {tabs.map((t) => {
          const selected = tab === t.key;
          const Icon = t.icon;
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
                <Icon aria-hidden="true" className="size-4" />
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    selected ? "bg-iris/[0.08] text-iris" : "bg-canvas text-muted",
                  )}
                >
                  {t.count}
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
                icon={CalendarCheck}
                title="还没有预约记录"
                description="在市场大厅找到心仪的车辆后，点击「发起预约看车」即可约定校内地标验车。"
                action={
                  <Link href="/" className={buttonVariants({ variant: "primary" })}>
                    去市场大厅看看
                  </Link>
                }
              />
            ) : visibleReservations.length === 0 ? (
              <EmptyState size="compact" title="该状态下暂无预约" description="切换其他筛选条件查看。" />
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {visibleReservations.map((r) => (
                  <li key={r.id}>
                    <BuyerReservationCard reservation={r} />
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
        </section>
      ) : (
        <section
          id={`${tabsId}-panel-favorites`}
          role="tabpanel"
          aria-labelledby={`${tabsId}-tab-favorites`}
        >
          <Reveal active={panelTouched}>
            {favorites.length === 0 ? (
              <EmptyState
                icon={Heart}
                title="收藏夹还是空的"
                description="在车辆详情页点击「收藏」，方便之后对比价格与车况。"
                action={
                  <Link href="/" className={buttonVariants({ variant: "primary" })}>
                    去市场大厅看看
                  </Link>
                }
              />
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {favorites.map((vehicle) => (
                  <li key={vehicle.id} className="flex flex-col gap-2">
                    <VehicleCard vehicle={vehicle} />
                    <UnfavoriteButton
                      vehicleId={vehicle.id}
                      onRemoved={() =>
                        setRemovedFavorites((prev) => new Set(prev).add(vehicle.id))
                      }
                    />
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
/*                              Unfavorite button                             */
/* -------------------------------------------------------------------------- */

function UnfavoriteButton({ vehicleId, onRemoved }: { vehicleId: string; onRemoved: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unfavorite() {
    setPending(true);
    setError(null);
    try {
      const res = await apiFetch<FavoriteToggleResultDto>("/api/v1/favorites/toggle", {
        method: "POST",
        body: { vehicleId },
      });
      if (!res.isFavorited) {
        onRemoved();
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "取消收藏失败，请稍后重试"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-1">
      <Button variant="outline" size="sm" className="w-full" onClick={unfavorite} loading={pending}>
        <HeartOff aria-hidden="true" />
        取消收藏
      </Button>
      <FieldError message={error} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Reservation card                              */
/* -------------------------------------------------------------------------- */

function BuyerReservationCard({ reservation: r }: { reservation: ReservationItemDto }) {
  const router = useRouter();
  const priceId = useId();
  const [agreedPrice, setAgreedPrice] = useState(String(r.agreedPrice ?? r.vehicle.askingPrice));
  const [priceError, setPriceError] = useState<string | null>(null);
  const [pending, setPending] = useState<"confirm" | "cancel" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const contact = r.status === "ACCEPTED" ? r.counterparty.unlockedContact : null;

  async function confirmDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(agreedPrice);
    if (!Number.isInteger(price) || price < 100 || price > 30000) {
      setPriceError("成交价格需为 100 ~ 30000 之间的整数");
      return;
    }
    setPending("confirm");
    setPriceError(null);
    setError(null);
    try {
      await apiFetch<ReservationItemDto>(`/api/v1/reservations/${r.id}/confirm`, {
        method: "POST",
        body: { agreedPrice: price },
      });
      setNotice("已确认成交，感谢使用西浦二手电动车平台");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors?.agreedPrice) {
        setPriceError(err.fieldErrors.agreedPrice.join("；"));
      } else {
        setError(errorMessage(err, "确认成交失败，请稍后重试"));
      }
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  async function cancel() {
    setPending("cancel");
    setError(null);
    try {
      await apiFetch<ReservationItemDto>(`/api/v1/reservations/${r.id}/cancel`, { method: "POST" });
      setNotice("预约已取消");
      setConfirmCancel(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "取消预约失败，请稍后重试"));
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="h-full overflow-hidden transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(1,5,68,0.05),0_20px_44px_-26px_rgba(109,40,217,0.45)]">
      <div className="flex gap-4 p-4">
        <Link
          href={`/vehicles/${r.vehicle.id}`}
          className={cn(
            "group relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-canvas sm:w-36",
            focusRingClass,
          )}
        >
          {r.vehicle.coverImage ? (
            <img
              src={r.vehicle.coverImage}
              alt={`${r.vehicle.brand} ${r.vehicle.model} 封面`}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <VehiclePhotoPlaceholder className="size-full" />
          )}
        </Link>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <ReservationStatusBadge status={r.status} />
            {r.vehicle.status !== "AVAILABLE" ? (
              <VehicleStatusBadge status={r.vehicle.status} />
            ) : null}
          </div>
          <Link
            href={`/vehicles/${r.vehicle.id}`}
            className="line-clamp-2 rounded text-sm leading-snug font-semibold text-ink hover:text-iris"
          >
            {r.vehicle.title}
          </Link>
          <p className="text-lg font-semibold tracking-[-0.02em] text-brand tabular-nums">
            {formatPrice(r.vehicle.askingPrice)}
            {r.agreedPrice !== null ? (
              <span className="ml-2 text-xs font-normal text-muted">
                成交价 {formatPrice(r.agreedPrice)}
              </span>
            ) : null}
          </p>
          <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
            卖家 <span className="text-ink">{r.counterparty.name}</span>
            {r.counterparty.studentVerified ? (
              <Badge variant="accent" className="py-0">
                <ShieldCheck aria-hidden="true" />
                西浦认证
              </Badge>
            ) : null}
            <span>· {CAMPUS_ZONE_FULL_LABELS[r.counterparty.campusZone]}</span>
          </p>
        </div>
      </div>

      <div className="space-y-3 border-t border-border/70 bg-canvas/30 px-4 py-3.5">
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
          {r.buyerNote ? (
            <div className="flex items-start gap-1.5 sm:col-span-2">
              <dt className="flex shrink-0 items-center gap-1 text-muted">
                <MessageSquareText aria-hidden="true" className="size-3.5" />
                我的留言
              </dt>
              <dd className="break-words text-ink">{r.buyerNote}</dd>
            </div>
          ) : null}
        </dl>

        {/* Contact privacy: only ACCEPTED + backend-unlocked contact is ever rendered. */}
        {contact ? (
          <div className="space-y-1.5 rounded-xl border border-accent/25 bg-gradient-to-br from-accent/[0.08] to-[#2dd4bf]/[0.05] p-3">
            <p className="flex items-center gap-1 text-xs font-medium text-accent-strong">
              <UnlockKeyhole aria-hidden="true" className="size-3.5" />
              卖家已接受，联系方式已解锁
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
                <dd className="font-medium text-ink tabular-nums select-all">
                  {contact.phone ?? "未填写"}
                </dd>
              </div>
            </dl>
          </div>
        ) : r.status === "PENDING" ? (
          <p className="flex items-start gap-1.5 rounded-xl border border-warning/25 bg-warning/8 px-3 py-2 text-xs leading-relaxed text-warning">
            <CalendarClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              等待卖家确认，截止{" "}
              <span className="tabular-nums">{formatDateTimeShanghai(r.expiresAt)}</span>
              ；超时未处理将自动失效。接受后解锁双方联系方式。
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-1.5 rounded-xl border border-dashed border-iris/20 bg-iris/[0.03] px-3 py-2 text-xs leading-relaxed text-muted">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-iris" />
            {r.status === "COMPLETED"
              ? "交易已完成，联系方式已重新隐藏以保护双方隐私。"
              : "预约已结束，联系方式保持隐藏。"}
          </p>
        )}

        {r.status === "ACCEPTED" ? (
          <form onSubmit={confirmDeal} className="space-y-1.5">
            <Label htmlFor={priceId} className="text-xs text-muted">
              线下已验车？填写实际成交价（元）
            </Label>
            <div className="flex gap-2">
              <Input
                id={priceId}
                type="number"
                inputMode="numeric"
                min={100}
                max={30000}
                step={1}
                value={agreedPrice}
                onChange={(e) => setAgreedPrice(e.target.value)}
                aria-invalid={priceError ? true : undefined}
                aria-describedby={priceError ? `${priceId}-error` : undefined}
                className="h-9 tabular-nums"
              />
              <Button type="submit" size="sm" className="h-9" loading={pending === "confirm"} disabled={pending !== null}>
                <Handshake aria-hidden="true" />
                确认成交
              </Button>
            </div>
            <FieldError id={`${priceId}-error`} message={priceError} />
          </form>
        ) : null}

        {error ? (
          <p role="alert" className="flex items-start gap-1.5 rounded-xl border border-danger/20 bg-danger/8 px-3 py-2 text-xs text-danger">
            <CircleX aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="flex items-center gap-1.5 text-xs text-accent-strong">
            <CircleCheck aria-hidden="true" className="size-3.5" />
            {notice}
          </p>
        ) : null}

        {r.status === "PENDING" || r.status === "ACCEPTED" ? (
          <div className="flex justify-end gap-2">
            {confirmCancel ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)} disabled={pending !== null}>
                  保留预约
                </Button>
                <Button variant="danger" size="sm" onClick={cancel} loading={pending === "cancel"} disabled={pending !== null}>
                  确认取消
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setConfirmCancel(true)} disabled={pending !== null}>
                取消预约
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
