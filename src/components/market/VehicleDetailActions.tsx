"use client";

import {
  ArrowLeftRight,
  CalendarClock,
  CalendarPlus,
  CircleCheck,
  CircleX,
  Handshake,
  Heart,
  Info,
  MapPin,
  PencilLine,
  ShieldCheck,
  Store,
  TriangleAlert,
  UnlockKeyhole,
  type LucideIcon,
} from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Reveal } from "@/components/motion/MotionPrimitives";
import {
  Button,
  buttonVariants,
  FieldError,
  Input,
  Label,
  ReservationStatusBadge,
  Textarea,
} from "@/components/ui";
import type { CampusZone } from "@prisma/client";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import {
  CAMPUS_OF_ZONE,
  CAMPUS_PICKUP_LANDMARKS,
  getPickupLandmarkGroups,
} from "@/lib/constants/xjtlu";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type { VehicleDetailDto } from "@/types/market";
import type { FavoriteToggleResultDto, ReservationItemDto } from "@/types/transaction";

type FieldErrors = Record<string, string[]>;

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

/* -------------------------------------------------------------------------- */
/*                                   Notice                                   */
/* -------------------------------------------------------------------------- */

function Notice({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "brand" | "accent" | "warning" | "danger" | "neutral";
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "flex gap-2.5 rounded-xl border px-3.5 py-3",
        tone === "brand" && "border-iris/15 bg-gradient-to-br from-iris/[0.06] to-orchid/[0.05]",
        tone === "accent" && "border-accent/25 bg-gradient-to-br from-accent/[0.08] to-[#2dd4bf]/[0.05]",
        tone === "warning" && "border-warning/25 bg-warning/8",
        tone === "danger" && "border-danger/20 bg-danger/8",
        tone === "neutral" && "border-border/80 bg-canvas",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "brand" && "text-iris",
          tone === "accent" && "text-accent-strong",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-danger",
          tone === "neutral" && "text-muted",
        )}
      />
      <div className="min-w-0 space-y-1">
        <p
          className={cn(
            "text-sm font-medium",
            tone === "brand" && "text-brand",
            tone === "accent" && "text-accent-strong",
            tone === "warning" && "text-warning",
            tone === "danger" && "text-danger",
            tone === "neutral" && "text-ink",
          )}
        >
          {title}
        </p>
        {children ? <div className="text-xs leading-relaxed text-muted">{children}</div> : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Favorite control                             */
/* -------------------------------------------------------------------------- */

export function VehicleFavoriteControl({ detail }: { detail: VehicleDetailDto }) {
  const router = useRouter();
  const { viewer } = detail;
  const interactive = viewer.authenticated && !viewer.isOwner && viewer.activeRole === "BUYER";

  const [isFavorited, setIsFavorited] = useState(viewer.isFavorited);
  const [count, setCount] = useState(detail.favoriteCount);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      const res = await apiFetch<FavoriteToggleResultDto>("/api/v1/favorites/toggle", {
        method: "POST",
        body: { vehicleId: detail.id },
      });
      setIsFavorited(res.isFavorited);
      setCount(res.favoriteCount);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "收藏操作失败，请稍后重试"));
    } finally {
      setPending(false);
    }
  }

  if (!interactive) {
    return (
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Heart
          aria-hidden="true"
          className={cn("size-3.5", viewer.isFavorited && "fill-orchid text-orchid")}
        />
        {detail.favoriteCount} 人收藏
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={isFavorited}
        aria-busy={pending || undefined}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium tabular-nums transition-[border-color,background-color,color,transform] duration-200 active:scale-[0.97]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris",
          "disabled:cursor-wait disabled:opacity-60",
          isFavorited
            ? "border-orchid/30 bg-orchid/[0.08] text-orchid-strong hover:bg-orchid/[0.12]"
            : "border-border bg-surface text-ink hover:border-orchid/40 hover:text-orchid-strong",
        )}
      >
        <motion.span
          aria-hidden="true"
          className="inline-flex"
          initial={false}
          animate={isFavorited ? { scale: [1, 1.35, 1] } : { scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <Heart
            aria-hidden="true"
            className={cn("size-3.5", isFavorited && "fill-orchid text-orchid")}
          />
        </motion.span>
        {isFavorited ? "已收藏" : "收藏"}
        <span className="text-muted">· {count} 人收藏</span>
      </button>
      {error ? (
        <span role="alert" className="text-[11px] text-danger">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Action panel                                  */
/* -------------------------------------------------------------------------- */

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function defaultScheduledAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(14, 0, 0, 0);
  return toDatetimeLocalValue(d);
}

export function VehicleDetailActions({ detail }: { detail: VehicleDetailDto }) {
  const { viewer } = detail;
  const loginHref = `/login?next=${encodeURIComponent(`/vehicles/${detail.id}`)}`;

  if (viewer.isOwner) {
    const locked = detail.status === "RESERVED" || detail.status === "SOLD";
    return (
      <div className="space-y-3">
        <Notice tone="brand" icon={Store} title="这是您发布的车辆">
          买家看不到你的联系方式，直到你在卖家工作台接受其预约。
          {detail.moderationStatus === "PENDING_REVIEW" ? (
            <span className="mt-1 block text-warning">
              定价待核查：{detail.anomalyReason ?? "挂牌价偏离同类参考区间，管理员核查后恢复正常展示。"}
            </span>
          ) : null}
        </Notice>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/seller" className={cn(buttonVariants({ variant: "primary" }), "w-full")}>
            <Store aria-hidden="true" />
            卖家工作台
          </Link>
          {locked ? (
            <span
              aria-disabled="true"
              title="已预订或已成交的车辆不可编辑"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "pointer-events-none w-full opacity-50",
              )}
            >
              <PencilLine aria-hidden="true" />
              暂不可编辑
            </span>
          ) : (
            <Link
              href={`/seller/${detail.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              <PencilLine aria-hidden="true" />
              编辑车辆
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (viewer.canSwitchToBuyer || viewer.activeRole === "SELLER") {
    return <SwitchToBuyerPanel />;
  }

  if (viewer.activeRole === "ADMIN") {
    return (
      <Notice tone="neutral" icon={ShieldCheck} title="管理员视角仅供查看">
        管理员不参与交易；如需核查定价请前往
        <Link href="/admin/dashboard" className="mx-0.5 font-medium text-brand hover:underline">
          数据大盘
        </Link>
        。
      </Notice>
    );
  }

  if (!viewer.authenticated) {
    return (
      <div className="space-y-2">
        <Link href={loginHref} className={cn(buttonVariants({ variant: "primary" }), "w-full")}>
          <CalendarClock aria-hidden="true" />
          登录后预约看车
        </Link>
        <p className="text-center text-xs text-muted">
          仅限西浦邮箱认证师生，预约被卖家确认后解锁联系方式
        </p>
      </div>
    );
  }

  // BUYER perspective from here on.
  const r = viewer.reservation;
  if (r && (r.status === "PENDING" || r.status === "ACCEPTED")) {
    return <ActiveReservationPanel detail={detail} reservation={r} />;
  }

  if (r && r.status === "COMPLETED") {
    return (
      <Notice tone="brand" icon={Handshake} title="你已完成这辆车的交割">
        成交价 {r.agreedPrice !== null ? formatPrice(r.agreedPrice) : "—"}，可在
        <Link href="/reservations" className="mx-0.5 font-medium text-brand hover:underline">
          我的预约
        </Link>
        中查看记录。
      </Notice>
    );
  }

  if (detail.status !== "AVAILABLE") {
    const text =
      detail.status === "RESERVED"
        ? "该车已被其他同学预订锁定，若对方取消将重新开放预约。"
        : detail.status === "SOLD"
          ? "该车已线下成交，可返回市场大厅查看相似车辆。"
          : "卖家已将该车下架，暂不接受预约。";
    return (
      <Notice tone="neutral" icon={Info} title="该车辆当前不可预约">
        {text}
      </Notice>
    );
  }

  return <BookingPanel detail={detail} previousStatus={r?.status ?? null} />;
}

/* -------------------------------------------------------------------------- */
/*                              Switch to buyer                               */
/* -------------------------------------------------------------------------- */

function SwitchToBuyerPanel() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function switchRole() {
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
    <div className="space-y-3">
      <Notice tone="warning" icon={TriangleAlert} title="当前为卖家视角，暂不能预约">
        买卖身份严格分离，避免误操作。切换为买家视角后即可收藏与发起预约。
      </Notice>
      <Button className="w-full" onClick={switchRole} loading={pending} loadingText="切换中…">
        <ArrowLeftRight aria-hidden="true" />
        切换为买家视角
      </Button>
      {error ? <FieldError message={error} className="text-center" /> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                          Pending / accepted panel                          */
/* -------------------------------------------------------------------------- */

type ViewerReservation = NonNullable<VehicleDetailDto["viewer"]["reservation"]>;

function ActiveReservationPanel({
  detail,
  reservation: r,
}: {
  detail: VehicleDetailDto;
  reservation: ViewerReservation;
}) {
  const router = useRouter();
  const priceId = useId();
  const [agreedPrice, setAgreedPrice] = useState(String(r.agreedPrice ?? detail.askingPrice));
  const [pending, setPending] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  async function confirmDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(agreedPrice);
    if (!Number.isInteger(price) || price < 100 || price > 30000) {
      setPriceError("成交价格需为 100 ~ 30000 之间的整数");
      return;
    }
    setPending("confirm");
    setError(null);
    setPriceError(null);
    try {
      await apiFetch<ReservationItemDto>(`/api/v1/reservations/${r.id}/confirm`, {
        method: "POST",
        body: { agreedPrice: price },
      });
      setDone("已确认成交，车辆已标记为「已成交」");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors?.agreedPrice) {
        setPriceError(err.fieldErrors.agreedPrice.join("；"));
      } else {
        setError(errorMessage(err, "确认成交失败，请稍后重试"));
      }
    } finally {
      setPending(null);
    }
  }

  async function cancelReservation() {
    setPending("cancel");
    setError(null);
    try {
      await apiFetch<ReservationItemDto>(`/api/v1/reservations/${r.id}/cancel`, {
        method: "POST",
      });
      setDone("预约已取消");
      setConfirmCancel(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "取消预约失败，请稍后重试"));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-border/80 bg-canvas/60 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">我的预约</span>
        <ReservationStatusBadge status={r.status} />
      </div>

      <dl className="grid gap-2 text-sm">
        <div className="flex items-start gap-2">
          <dt className="flex shrink-0 items-center gap-1 text-muted">
            <CalendarClock aria-hidden="true" className="size-3.5" />
            看车时间
          </dt>
          <dd className="ml-auto text-right text-ink tabular-nums">
            {formatDateTimeShanghai(r.scheduledAt)}
          </dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="flex shrink-0 items-center gap-1 text-muted">
            <MapPin aria-hidden="true" className="size-3.5" />
            约定地标
          </dt>
          <dd className="ml-auto text-right text-ink">{r.pickupLandmark}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="text-muted">{r.status === "PENDING" ? "确认截止" : "锁定有效至"}</dt>
          <dd className="ml-auto text-right text-warning tabular-nums">
            {formatDateTimeShanghai(r.expiresAt)}
          </dd>
        </div>
        {r.buyerNote ? (
          <div className="flex items-start gap-2">
            <dt className="shrink-0 text-muted">留言</dt>
            <dd className="ml-auto text-right break-words text-ink">{r.buyerNote}</dd>
          </div>
        ) : null}
      </dl>

      {r.status === "PENDING" ? (
        <p className="text-xs leading-relaxed text-muted">
          等待卖家确认中；超过截止时间未处理将自动失效。卖家接受后将解锁双方联系方式。
        </p>
      ) : (
        <>
          <Notice tone="accent" icon={UnlockKeyhole} title="卖家已确认，卖家卡片已解锁微信 / 手机">
            请按约定时间到校内地标验车，逐项核对下方交割清单后再付款。
          </Notice>
          <form onSubmit={confirmDeal} className="space-y-2 rounded-xl border border-border/80 bg-surface p-3 shadow-[0_1px_2px_rgba(1,5,68,0.04)]">
            <Label htmlFor={priceId} required>
              线下实际成交价（元）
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
                className="tabular-nums"
              />
              <Button type="submit" loading={pending === "confirm"} disabled={pending !== null}>
                <Handshake aria-hidden="true" />
                确认成交
              </Button>
            </div>
            <FieldError id={`${priceId}-error`} message={priceError} />
            <p className="text-xs text-muted">线下已验车后再确认，确认后车辆将标记为「已成交」。</p>
          </form>
        </>
      )}

      {error ? (
        <Notice tone="danger" icon={CircleX} title={error} />
      ) : null}
      {done ? <Notice tone="accent" icon={CircleCheck} title={done} /> : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        {confirmCancel ? (
          <div className="flex flex-1 gap-2">
            <Button
              variant="danger"
              size="sm"
              className="flex-1"
              loading={pending === "cancel"}
              disabled={pending !== null}
              onClick={cancelReservation}
            >
              确认取消
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmCancel(false)}
              disabled={pending !== null}
            >
              保留预约
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setConfirmCancel(true)}
            disabled={pending !== null}
          >
            取消预约
          </Button>
        )}
        <Link
          href="/reservations"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "flex-1")}
        >
          查看我的预约
        </Link>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Booking form                                */
/* -------------------------------------------------------------------------- */

function BookingPanel({
  detail,
  previousStatus,
}: {
  detail: VehicleDetailDto;
  previousStatus: ViewerReservation["status"] | null;
}) {
  const router = useRouter();
  const baseId = useId();
  const [open, setOpen] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [minScheduledAt, setMinScheduledAt] = useState<string | undefined>(undefined);
  const [pickupLandmark, setPickupLandmark] = useState(detail.pickupLandmark);
  const [landmarkZone, setLandmarkZone] = useState<CampusZone>(detail.campusZone);
  const [buyerNote, setBuyerNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);

  const detailCampus = CAMPUS_OF_ZONE[detail.campusZone];
  const landmarkGroups = getPickupLandmarkGroups(detailCampus);
  const presets = CAMPUS_PICKUP_LANDMARKS[landmarkZone] ?? [];

  function openForm() {
    if (!scheduledAt) setScheduledAt(defaultScheduledAt());
    setMinScheduledAt(toDatetimeLocalValue(new Date()));
    setOpen(true);
  }

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const ts = Date.parse(scheduledAt);
    if (!scheduledAt || Number.isNaN(ts)) {
      next.scheduledAt = ["请选择有效的看车时间"];
    } else if (ts <= Date.now()) {
      next.scheduledAt = ["看车时间需晚于当前时间"];
    }
    const landmark = pickupLandmark.trim();
    if (landmark.length < 2) next.pickupLandmark = ["请填写约定交割地标（至少 2 个字符）"];
    else if (landmark.length > 60) next.pickupLandmark = ["约定交割地标不能超过 60 个字符"];
    if (buyerNote.trim().length > 300) next.buyerNote = ["留言备注不能超过 300 个字符"];
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validate();
    setFieldErrors(clientErrors);
    setError(null);
    if (Object.keys(clientErrors).length > 0) return;

    setPending(true);
    try {
      await apiFetch<ReservationItemDto>("/api/v1/reservations", {
        method: "POST",
        body: {
          vehicleId: detail.id,
          scheduledAt: new Date(scheduledAt).toISOString(),
          pickupLandmark: pickupLandmark.trim(),
          buyerNote: buyerNote.trim(),
        },
      });
      setSuccess(true);
      setOpen(false);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
      setError(errorMessage(err, "预约提交失败，请稍后重试"));
    } finally {
      setPending(false);
    }
  }

  const errId = (name: string) => `${baseId}-${name}-error`;

  if (success) {
    return (
      <Notice tone="accent" icon={CircleCheck} title="预约已提交，等待卖家确认">
        卖家接受后将解锁双方微信 / 手机号；你可以在
        <Link href="/reservations" className="mx-0.5 font-medium text-brand hover:underline">
          我的预约
        </Link>
        中随时查看进度。
      </Notice>
    );
  }

  return (
    <div className="space-y-2">
      {previousStatus && previousStatus !== "COMPLETED" ? (
        <p className="text-xs text-muted">
          你之前的预约{previousStatus === "EXPIRED" ? "已超时失效" : previousStatus === "REJECTED" ? "未被卖家接受" : "已取消"}
          ，可重新发起。
        </p>
      ) : null}

      <Button
        className="w-full"
        variant={open ? "outline" : "primary"}
        aria-expanded={open}
        aria-controls={`${baseId}-form`}
        onClick={() => (open ? setOpen(false) : openForm())}
      >
        <CalendarPlus aria-hidden="true" />
        {open ? "收起预约表单" : "发起预约看车"}
      </Button>

      {open ? (
        <Reveal y={6}>
          <form
            id={`${baseId}-form`}
            onSubmit={submit}
            noValidate
            className="space-y-3 rounded-2xl border border-iris/15 bg-gradient-to-b from-iris/[0.04] to-canvas/60 p-3.5"
          >
            <div className="space-y-1.5">
              <Label htmlFor={`${baseId}-time`} required>
                期望看车时间
              </Label>
              <Input
                id={`${baseId}-time`}
                type="datetime-local"
                value={scheduledAt}
                min={minScheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                aria-invalid={fieldErrors.scheduledAt ? true : undefined}
                aria-describedby={fieldErrors.scheduledAt ? errId("scheduledAt") : undefined}
                className="tabular-nums"
              />
              <FieldError id={errId("scheduledAt")} message={fieldErrors.scheduledAt} />
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${baseId}-landmark`} required>
                约定交割地标
              </Label>
              {detailCampus === "SUZHOU" ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-muted">
                    可在四大公寓与苏州教学区之间自由切换选择交割地点，也可直接输入：
                  </p>
                  <div className="flex flex-wrap gap-1" role="group" aria-label="切换可约交割片区">
                    <button
                      type="button"
                      onClick={() => {
                        setLandmarkZone(detail.campusZone);
                        setPickupLandmark(detail.pickupLandmark);
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                        pickupLandmark === detail.pickupLandmark && landmarkZone === detail.campusZone
                          ? "border-brand/30 bg-brand/[0.08] text-brand"
                          : "border-border bg-white text-muted hover:text-ink",
                      )}
                    >
                      卖家推荐
                    </button>
                    {landmarkGroups.map((group) => (
                      <button
                        key={group.zone}
                        type="button"
                        onClick={() => setLandmarkZone(group.zone)}
                        aria-pressed={landmarkZone === group.zone}
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          landmarkZone === group.zone
                            ? "border-iris/35 bg-iris/[0.1] text-iris"
                            : "border-border bg-white text-muted hover:text-ink",
                        )}
                      >
                        {group.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {presets.length > 0 ? (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="校内常用地标">
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPickupLandmark(preset)}
                      aria-pressed={pickupLandmark === preset}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs transition-colors",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris",
                        pickupLandmark === preset
                          ? "border-iris/30 bg-iris/[0.08] font-medium text-iris"
                          : "border-border bg-surface text-muted hover:border-iris/25 hover:text-ink",
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              ) : null}
              <Input
                id={`${baseId}-landmark`}
                value={pickupLandmark}
                maxLength={60}
                placeholder="或输入具体交易地点（如公寓门口、教学楼车棚）"
                onChange={(e) => setPickupLandmark(e.target.value)}
                aria-invalid={fieldErrors.pickupLandmark ? true : undefined}
                aria-describedby={fieldErrors.pickupLandmark ? errId("pickupLandmark") : undefined}
              />
              <FieldError id={errId("pickupLandmark")} message={fieldErrors.pickupLandmark} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${baseId}-note`}>给卖家留言（可选）</Label>
              <Textarea
                id={`${baseId}-note`}
                rows={3}
                maxLength={300}
                value={buyerNote}
                placeholder="例如：想试骑一下，是否可以带上充电器？"
                onChange={(e) => setBuyerNote(e.target.value)}
                aria-invalid={fieldErrors.buyerNote ? true : undefined}
                aria-describedby={fieldErrors.buyerNote ? errId("buyerNote") : undefined}
              />
              <div className="flex justify-between gap-2">
                <FieldError id={errId("buyerNote")} message={fieldErrors.buyerNote} />
                <span className="ml-auto text-[11px] text-muted tabular-nums">
                  {buyerNote.length}/300
                </span>
              </div>
            </div>

            {error ? <Notice tone="danger" icon={CircleX} title={error} /> : null}

            <Button type="submit" className="w-full" loading={pending} loadingText="提交中…">
              提交预约
            </Button>
            <p className="text-center text-xs text-muted">
              卖家 48 小时内确认 · 接受后解锁双方校内联系方式
            </p>
          </form>
        </Reveal>
      ) : (
        <p className="text-center text-xs text-muted">卖家确认后解锁校内联系方式（微信 / 手机）</p>
      )}
    </div>
  );
}
