"use client";

import type { AccountStatus, ModerationStatus, VehicleStatus } from "@prisma/client";
import {
  Ban,
  BadgeCheck,
  CircleCheck,
  CircleX,
  ExternalLink,
  FileSearch,
  Search,
  ShieldCheck,
  Undo2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  focusRingClass,
  Input,
  ModerationStatusBadge,
  RoleBadge,
  Select,
  Skeleton,
  VehicleStatusBadge,
  type BadgeVariant,
} from "@/components/ui";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { CAMPUS_ZONE_FULL_LABELS, PRICING_ANOMALY_HIGH_RATIO, PRICING_ANOMALY_LOW_RATIO } from "@/lib/constants/xjtlu";
import { cn, formatDateTimeShanghai, formatPrice } from "@/lib/utils";
import type {
  AdminAuditLogRowDto,
  AdminPaginatedResult,
  AdminUserRowDto,
  AdminVehicleRowDto,
} from "@/types/admin";

const nf = (value: number) => value.toLocaleString("zh-CN");
const PAGE_SIZE = 20;

/* -------------------------------------------------------------------------- */
/*                                 CSV export                                 */
/* -------------------------------------------------------------------------- */

export type AdminExportType = "vehicles" | "orders";
export type AdminExportRange = "7d" | "30d" | "90d" | "180d" | "all";

export const CSV_EXPORT_SUCCESS_MESSAGE = "CSV 已导出（含 UTF-8 BOM 与公式注入防护），操作已写入审计日志";

function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through to plain filename */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain?.[1]?.trim() || null;
}

/**
 * Download a server-generated CSV (`text/csv; charset=utf-8`).
 * Uses native fetch because `apiFetch` would try to parse JSON.
 * Resolves with the saved filename; rejects with a user-facing Chinese message.
 */
export async function downloadAdminCsv(
  type: AdminExportType,
  range: AdminExportRange,
): Promise<{ filename: string }> {
  let res: Response;
  try {
    res = await fetch("/api/v1/admin/export", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, range }),
    });
  } catch {
    throw new Error("网络异常，CSV 导出失败，请稍后重试");
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: { message?: string } } | null;
      if (body?.error?.message) message = body.error.message;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(`CSV 导出失败：${message}`);
  }

  const filename =
    parseContentDispositionFilename(res.headers.get("content-disposition")) ?? `xjtlu-${type}.csv`;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename };
}

/* -------------------------------------------------------------------------- */
/*                               Shared plumbing                              */
/* -------------------------------------------------------------------------- */

interface Feedback {
  tone: "success" | "error";
  message: string;
  conflict?: boolean;
}

function toFeedback(err: unknown, fallback: string): Feedback {
  if (err instanceof ApiClientError) {
    return { tone: "error", message: err.message, conflict: err.status === 409 };
  }
  return { tone: "error", message: fallback };
}

function FeedbackBanner({ feedback, onDismiss }: { feedback: Feedback; onDismiss: () => void }) {
  const success = feedback.tone === "success";
  return (
    <div
      role={success ? "status" : "alert"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm",
        success ? "border-accent/25 bg-accent/8 text-accent-strong" : "border-danger/20 bg-danger/8 text-danger",
      )}
    >
      <div className="flex items-start gap-2">
        {success ? (
          <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        ) : (
          <CircleX aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        )}
        <div className="space-y-0.5">
          {feedback.conflict ? <p className="font-semibold">操作冲突（HTTP 409）</p> : null}
          <p>{feedback.message}</p>
          {feedback.conflict ? <p className="text-xs opacity-80">数据已被其他操作更新，列表已刷新为最新状态。</p> : null}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="关闭提示"
        className={cn("rounded p-0.5 opacity-70 hover:opacity-100", focusRingClass)}
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/**
 * Keyed list loader: the result remembers which query produced it, so
 * `loading` is derived (no synchronous setState inside the effect).
 */
function useAdminList<T>(url: string, reloadToken: number) {
  const key = `${url}#${reloadToken}`;
  const [result, setResult] = useState<{ key: string; data: AdminPaginatedResult<T> } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<AdminPaginatedResult<T>>(url)
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFailure({
          key,
          message: err instanceof ApiClientError ? err.message : "列表加载失败，请检查网络后重试",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [url, key]);

  const error = failure?.key === key ? failure.message : null;
  const loading = result?.key !== key && error === null;
  return {
    data: result?.data ?? null,
    loading,
    error,
    patchItem: (id: string, next: T & { id: string }) =>
      setResult((prev) =>
        prev
          ? {
              ...prev,
              data: {
                ...prev.data,
                items: prev.data.items.map((item) => ((item as { id: string }).id === id ? next : item)),
              },
            }
          : prev,
      ),
  };
}

function buildQuery(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === "ALL") continue;
    search.set(k, String(v));
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

function SearchBox({
  id,
  placeholder,
  initial,
  onSubmit,
}: {
  id: string;
  placeholder: string;
  initial: string;
  onSubmit: (q: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(draft.trim());
  }
  return (
    <form role="search" onSubmit={handle} className="flex min-w-0 flex-1 gap-2 sm:max-w-sm">
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <Input
          id={id}
          type="search"
          value={draft}
          maxLength={80}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          className="pl-9"
        />
      </div>
      <Button type="submit" variant="outline">
        搜索
      </Button>
    </form>
  );
}

function FilterSelect<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (value: V) => void;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-xs text-muted">
      <span className="shrink-0">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value as V)} className="h-9 min-w-32">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

function Pagination({
  data,
  loading,
  onPage,
}: {
  data: AdminPaginatedResult<unknown> | null;
  loading: boolean;
  onPage: (page: number) => void;
}) {
  if (!data) return null;
  const totalPages = Math.max(1, data.totalPages);
  return (
    <nav
      aria-label="分页"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted"
    >
      <span className="tabular-nums">
        共 <span className="font-medium text-ink">{nf(data.total)}</span> 条 · 第 {data.page} / {totalPages} 页
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={loading || data.page <= 1}
          onClick={() => onPage(data.page - 1)}
        >
          上一页
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || data.page >= totalPages}
          onClick={() => onPage(data.page + 1)}
        >
          下一页
        </Button>
      </div>
    </nav>
  );
}

function PanelShell({
  title,
  description,
  toolbar,
  feedback,
  onDismissFeedback,
  loading,
  error,
  onRetry,
  children,
  footer,
}: {
  title: string;
  description: string;
  toolbar: ReactNode;
  feedback: Feedback | null;
  onDismissFeedback: () => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-4 w-1 rounded-full bg-gradient-to-b from-iris to-orchid" />
            <CardTitle>{title}</CardTitle>
          </div>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">{toolbar}</div>
        {feedback ? <FeedbackBanner feedback={feedback} onDismiss={onDismissFeedback} /> : null}
        {error ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger/8 px-4 py-2.5 text-sm text-danger"
          >
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={onRetry}>
              重试
            </Button>
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div
          aria-busy={loading || undefined}
          className={cn("transition-opacity", loading && "pointer-events-none opacity-60")}
        >
          {children}
        </div>
        {footer}
      </CardContent>
    </Card>
  );
}

function TableSkeletonRows({ cols }: { cols: number }) {
  return (
    <>
      {Array.from({ length: 5 }, (_, i) => (
        <tr key={i} className="h-14">
          <td colSpan={cols} className="px-5">
            <Skeleton className="h-4 w-full rounded" />
          </td>
        </tr>
      ))}
    </>
  );
}

const thClass = "px-3 font-medium whitespace-nowrap";

/* -------------------------------------------------------------------------- */
/*                               Vehicles panel                               */
/* -------------------------------------------------------------------------- */

type ModerationFilter = "ALL" | ModerationStatus;
type VehicleStatusFilter = "ALL" | VehicleStatus;

const MODERATION_FILTER_OPTIONS: ReadonlyArray<{ value: ModerationFilter; label: string }> = [
  { value: "ALL", label: "全部审核状态" },
  { value: "PENDING_REVIEW", label: "定价待核查" },
  { value: "APPROVED", label: "正常展示" },
  { value: "REJECTED", label: "已驳回" },
];

const VEHICLE_STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: VehicleStatusFilter; label: string }> = [
  { value: "ALL", label: "全部交易状态" },
  { value: "AVAILABLE", label: "在售中" },
  { value: "RESERVED", label: "已预订" },
  { value: "SOLD", label: "已成交" },
  { value: "OFF_SHELF", label: "已下架" },
];

type ModerateAction = "APPROVE" | "REJECT" | "OFF_SHELF";

export interface AdminVehiclesPanelProps {
  initialModerationStatus?: ModerationFilter;
  onDataChanged?: () => void;
}

export function AdminVehiclesPanel({ initialModerationStatus = "ALL", onDataChanged }: AdminVehiclesPanelProps) {
  const [q, setQ] = useState("");
  const [moderationStatus, setModerationStatus] = useState<ModerationFilter>(initialModerationStatus);
  const [status, setStatus] = useState<VehicleStatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [editing, setEditing] = useState<{ id: string; kind: "REJECT" | "OFF_SHELF" } | null>(null);
  const [reason, setReason] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const url = buildQuery("/api/v1/admin/vehicles", { q, moderationStatus, status, page, pageSize: PAGE_SIZE });
  const list = useAdminList<AdminVehicleRowDto>(url, reloadToken);

  function openEditor(id: string, kind: "REJECT" | "OFF_SHELF") {
    setEditing({ id, kind });
    setReason("");
  }

  async function moderate(row: AdminVehicleRowDto, action: ModerateAction, actionReason?: string) {
    setPendingId(row.id);
    setFeedback(null);
    try {
      const next = await apiFetch<AdminVehicleRowDto>(`/api/v1/admin/vehicles/${row.id}/moderate`, {
        method: "POST",
        body: { action, ...(actionReason ? { reason: actionReason } : {}) },
      });
      list.patchItem(row.id, next);
      if ((moderationStatus !== "ALL" || status !== "ALL") && items.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        setReloadToken((t) => t + 1);
      }
      setEditing(null);
      setReason("");
      const verb = action === "APPROVE" ? "已通过并恢复展示" : action === "REJECT" ? "已驳回" : "已强制下架";
      setFeedback({ tone: "success", message: `「${row.title}」${verb}，操作已写入审计日志。` });
      onDataChanged?.();
    } catch (err) {
      const fb = toFeedback(err, "审核操作失败，请稍后重试");
      setFeedback(fb);
      if (fb.conflict) {
        setEditing(null);
        setReloadToken((t) => t + 1);
      }
    } finally {
      setPendingId(null);
    }
  }

  const items = list.data?.items ?? [];
  const cols = 7;

  return (
    <PanelShell
      title="车辆与定价审核"
      description={`挂牌价低于原价 ${Math.round(PRICING_ANOMALY_LOW_RATIO * 100)}% 或高于 ${Math.round(PRICING_ANOMALY_HIGH_RATIO * 100)}% 会自动进入「定价待核查」。已预订 / 已成交车辆受交易保护，不可驳回或下架。`}
      toolbar={
        <>
          <SearchBox
            id="admin-vehicles-q"
            placeholder="搜索标题、品牌型号或卖家邮箱"
            initial={q}
            onSubmit={(next) => {
              setQ(next);
              setPage(1);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <FilterSelect
              label="审核"
              value={moderationStatus}
              options={MODERATION_FILTER_OPTIONS}
              onChange={(v) => {
                setModerationStatus(v);
                setPage(1);
              }}
            />
            <FilterSelect
              label="交易"
              value={status}
              options={VEHICLE_STATUS_FILTER_OPTIONS}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
        </>
      }
      feedback={feedback}
      onDismissFeedback={() => setFeedback(null)}
      loading={list.loading}
      error={list.error}
      onRetry={() => setReloadToken((t) => t + 1)}
      footer={<Pagination data={list.data} loading={list.loading} onPage={setPage} />}
    >
      <div className="overflow-x-auto border-t border-border/70">
        <table className="w-full min-w-[1120px] text-sm">
          <thead className="bg-canvas text-xs font-medium text-muted">
            <tr className="h-10 text-left">
              <th scope="col" className={cn(thClass, "sticky left-0 z-10 bg-canvas pl-5")}>车辆</th>
              <th scope="col" className={thClass}>卖家</th>
              <th scope="col" className={cn(thClass, "text-right")}>挂牌价 / 原价</th>
              <th scope="col" className={thClass}>交易状态</th>
              <th scope="col" className={thClass}>审核状态</th>
              <th scope="col" className={thClass}>发布时间</th>
              <th scope="col" className={cn(thClass, "pr-5 text-right")}>操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.data === null && list.loading ? (
              <TableSkeletonRows cols={cols} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={cols}>
                  <EmptyState
                    size="compact"
                    icon={ShieldCheck}
                    title="没有符合条件的车辆"
                    description="调整搜索关键字或筛选条件后再试。"
                  />
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const ratio = row.originalPrice > 0 ? row.askingPrice / row.originalPrice : null;
                const flagged =
                  ratio !== null && (ratio < PRICING_ANOMALY_LOW_RATIO || ratio > PRICING_ANOMALY_HIGH_RATIO);
                const locked = row.status === "RESERVED" || row.status === "SOLD";
                const busy = pendingId === row.id;
                const isEditing = editing?.id === row.id;
                return (
                  <tr key={row.id} className="group align-top hover:bg-canvas">
                    <td className="sticky left-0 z-10 max-w-64 bg-surface px-3 py-2.5 pl-5 group-hover:bg-canvas">
                      <Link
                        href={`/vehicles/${row.id}`}
                        className={cn(
                          "inline-flex max-w-full items-center gap-1 rounded font-medium text-ink hover:text-brand hover:underline",
                          focusRingClass,
                        )}
                      >
                        <span className="truncate">{row.title}</span>
                        <ExternalLink aria-hidden="true" className="size-3 shrink-0 text-muted" />
                      </Link>
                      <p className="truncate text-xs text-muted">
                        {row.brand} {row.model} · {CAMPUS_ZONE_FULL_LABELS[row.campusZone]}
                      </p>
                    </td>
                    <td className="max-w-52 px-3 py-2.5">
                      <p className="truncate text-ink">{row.sellerName}</p>
                      <p className="truncate text-xs text-muted">{row.sellerEmail}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <p className="font-medium text-ink tabular-nums">{formatPrice(row.askingPrice)}</p>
                      <p className="text-xs tabular-nums">
                        <span className="text-muted line-through">{formatPrice(row.originalPrice)}</span>
                        {ratio !== null ? (
                          <span className={cn("ml-1.5", flagged ? "font-semibold text-danger" : "text-muted")}>
                            {(ratio * 100).toFixed(0)}%
                          </span>
                        ) : null}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <VehicleStatusBadge status={row.status} />
                    </td>
                    <td className="max-w-60 px-3 py-2.5">
                      <ModerationStatusBadge status={row.moderationStatus} />
                      {row.anomalyReason ? (
                        <p className="mt-1 text-xs leading-relaxed text-warning">{row.anomalyReason}</p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted tabular-nums">
                      {formatDateTimeShanghai(row.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 pr-5 text-right">
                      {isEditing ? (
                        <InlineVehicleEditor
                          kind={editing.kind}
                          title={row.title}
                          reason={reason}
                          onReasonChange={setReason}
                          busy={busy}
                          onCancel={() => setEditing(null)}
                          onSubmit={() =>
                            void moderate(row, editing.kind, reason.trim() || undefined)
                          }
                        />
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex flex-wrap justify-end gap-1">
                            {row.moderationStatus !== "APPROVED" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                loading={busy}
                                disabled={pendingId !== null && !busy}
                                onClick={() => void moderate(row, "APPROVE")}
                              >
                                <BadgeCheck aria-hidden="true" />
                                通过
                              </Button>
                            ) : null}
                            {row.moderationStatus !== "REJECTED" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={locked || pendingId !== null}
                                title={locked ? "已预订 / 已成交车辆受交易保护，不可驳回" : undefined}
                                onClick={() => openEditor(row.id, "REJECT")}
                                className="hover:text-danger"
                              >
                                驳回
                              </Button>
                            ) : null}
                            {row.status !== "OFF_SHELF" ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={locked || pendingId !== null}
                                title={locked ? "已预订 / 已成交车辆受交易保护，不可下架" : undefined}
                                onClick={() => openEditor(row.id, "OFF_SHELF")}
                                className="hover:text-danger"
                              >
                                下架
                              </Button>
                            ) : null}
                          </div>
                          {locked ? (
                            <span className="text-[11px] text-muted">交易进行中 · 不可驳回 / 下架</span>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}

function InlineVehicleEditor({
  kind,
  title,
  reason,
  onReasonChange,
  busy,
  onCancel,
  onSubmit,
}: {
  kind: "REJECT" | "OFF_SHELF";
  title: string;
  reason: string;
  onReasonChange: (value: string) => void;
  busy: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const reject = kind === "REJECT";
  const tooShort = reject && reason.trim().length < 2;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooShort) onSubmit();
      }}
      className="ml-auto flex w-64 flex-col gap-2 rounded-xl border border-danger/20 bg-danger/4 p-2.5 text-left"
    >
      <p className="text-xs font-medium text-danger">
        {reject ? "驳回后车辆将从市场隐藏" : `确认下架「${title}」？`}
      </p>
      <Input
        autoFocus
        value={reason}
        maxLength={200}
        onChange={(e) => onReasonChange(e.target.value)}
        placeholder={reject ? "驳回原因（必填，≥ 2 字）" : "下架说明（选填）"}
        aria-label={reject ? "驳回原因" : "下架说明"}
        aria-invalid={reject && reason.length > 0 && tooShort ? true : undefined}
        className="h-8 text-xs"
      />
      <div className="flex justify-end gap-1.5">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={busy}>
          取消
        </Button>
        <Button type="submit" size="sm" variant="danger" loading={busy} disabled={tooShort}>
          {reject ? "确认驳回" : "确认下架"}
        </Button>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Users panel                                */
/* -------------------------------------------------------------------------- */

type RoleFilter = "ALL" | "BUYER" | "SELLER" | "ADMIN";
type AccountStatusFilter = "ALL" | AccountStatus;

const ROLE_FILTER_OPTIONS: ReadonlyArray<{ value: RoleFilter; label: string }> = [
  { value: "ALL", label: "全部角色" },
  { value: "BUYER", label: "买家" },
  { value: "SELLER", label: "卖家" },
  { value: "ADMIN", label: "管理员" },
];

const ACCOUNT_STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: AccountStatusFilter; label: string }> = [
  { value: "ALL", label: "全部状态" },
  { value: "ACTIVE", label: "正常" },
  { value: "BANNED", label: "已封禁" },
];

const ACCOUNT_STATUS_META: Record<AccountStatus, { label: string; variant: BadgeVariant }> = {
  ACTIVE: { label: "正常", variant: "accent" },
  BANNED: { label: "已封禁", variant: "danger" },
};

export interface AdminUsersPanelProps {
  onDataChanged?: () => void;
}

export function AdminUsersPanel({ onDataChanged }: AdminUsersPanelProps) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<RoleFilter>("ALL");
  const [status, setStatus] = useState<AccountStatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [banningId, setBanningId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const url = buildQuery("/api/v1/admin/users", { q, role, status, page, pageSize: PAGE_SIZE });
  const list = useAdminList<AdminUserRowDto>(url, reloadToken);

  async function updateStatus(row: AdminUserRowDto, next: AccountStatus, actionReason?: string) {
    setPendingId(row.id);
    setFeedback(null);
    try {
      const updated = await apiFetch<AdminUserRowDto>(`/api/v1/admin/users/${row.id}/status`, {
        method: "PATCH",
        body: { status: next, ...(actionReason ? { reason: actionReason } : {}) },
      });
      list.patchItem(row.id, updated);
      if (status !== "ALL" && items.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        setReloadToken((t) => t + 1);
      }
      setBanningId(null);
      setReason("");
      setFeedback({
        tone: "success",
        message:
          next === "BANNED"
            ? `已封禁 ${row.name}（${row.email}），其全部在线会话已吊销。`
            : `已解除 ${row.name} 的封禁，账号恢复正常。`,
      });
      onDataChanged?.();
    } catch (err) {
      const fb = toFeedback(err, "账号状态更新失败，请稍后重试");
      setFeedback(fb);
      if (fb.conflict) {
        setBanningId(null);
        setReloadToken((t) => t + 1);
      }
    } finally {
      setPendingId(null);
    }
  }

  const items = list.data?.items ?? [];
  const cols = 7;

  return (
    <PanelShell
      title="用户管理"
      description="封禁会立即吊销该账号所有在线会话并阻止登录；管理员账号不可在此封禁。所有操作写入审计日志。"
      toolbar={
        <>
          <SearchBox
            id="admin-users-q"
            placeholder="搜索姓名或邮箱"
            initial={q}
            onSubmit={(next) => {
              setQ(next);
              setPage(1);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <FilterSelect
              label="角色"
              value={role}
              options={ROLE_FILTER_OPTIONS}
              onChange={(v) => {
                setRole(v);
                setPage(1);
              }}
            />
            <FilterSelect
              label="状态"
              value={status}
              options={ACCOUNT_STATUS_FILTER_OPTIONS}
              onChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
        </>
      }
      feedback={feedback}
      onDismissFeedback={() => setFeedback(null)}
      loading={list.loading}
      error={list.error}
      onRetry={() => setReloadToken((t) => t + 1)}
      footer={<Pagination data={list.data} loading={list.loading} onPage={setPage} />}
    >
      <div className="overflow-x-auto border-t border-border/70">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-canvas text-xs font-medium text-muted">
            <tr className="h-10 text-left">
              <th scope="col" className={cn(thClass, "sticky left-0 z-10 bg-canvas pl-5")}>用户</th>
              <th scope="col" className={thClass}>角色能力</th>
              <th scope="col" className={thClass}>校区</th>
              <th scope="col" className={cn(thClass, "text-right")}>挂牌 / 预约</th>
              <th scope="col" className={thClass}>账号状态</th>
              <th scope="col" className={thClass}>注册时间</th>
              <th scope="col" className={cn(thClass, "pr-5 text-right")}>操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.data === null && list.loading ? (
              <TableSkeletonRows cols={cols} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={cols}>
                  <EmptyState
                    size="compact"
                    icon={Users}
                    title="没有符合条件的用户"
                    description="调整搜索关键字或筛选条件后再试。"
                  />
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const busy = pendingId === row.id;
                const statusMeta = ACCOUNT_STATUS_META[row.status];
                return (
                  <tr key={row.id} className="group align-top hover:bg-canvas">
                    <td className="sticky left-0 z-10 max-w-64 bg-surface px-3 py-2.5 pl-5 group-hover:bg-canvas">
                      <p className="flex items-center gap-1.5 truncate font-medium text-ink">
                        <span className="truncate">{row.name}</span>
                        {row.studentVerified ? (
                          <Badge variant="accent" title="已通过西浦邮箱认证">
                            <BadgeCheck aria-hidden="true" />
                            已认证
                          </Badge>
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-muted">{row.email}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {row.canBuy ? <Badge variant="brand">买家</Badge> : null}
                        {row.isSeller ? <Badge variant="accent">卖家</Badge> : null}
                        {row.isAdmin ? <Badge variant="outline">管理员</Badge> : null}
                        {!row.canBuy && !row.isSeller && !row.isAdmin ? (
                          <span className="text-xs text-muted">—</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">{CAMPUS_ZONE_FULL_LABELS[row.campusZone]}</td>
                    <td className="px-3 py-2.5 text-right text-ink tabular-nums">
                      {nf(row.vehicleCount)} / {nf(row.reservationCount)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted tabular-nums">
                      {formatDateTimeShanghai(row.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 pr-5 text-right">
                      {row.isAdmin ? (
                        <span className="text-xs text-muted">管理员账号不可封禁</span>
                      ) : row.status === "BANNED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busy}
                          disabled={pendingId !== null && !busy}
                          onClick={() => void updateStatus(row, "ACTIVE")}
                        >
                          <Undo2 aria-hidden="true" />
                          解除封禁
                        </Button>
                      ) : banningId === row.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void updateStatus(row, "BANNED", reason.trim() || undefined);
                          }}
                          className="ml-auto flex w-64 flex-col gap-2 rounded-xl border border-danger/20 bg-danger/4 p-2.5 text-left"
                        >
                          <p className="text-xs leading-relaxed font-medium text-danger">
                            封禁后将立即吊销该账号所有在线会话
                          </p>
                          <Input
                            autoFocus
                            value={reason}
                            maxLength={200}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="封禁原因（建议填写，写入审计）"
                            aria-label="封禁原因"
                            className="h-8 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => setBanningId(null)}
                            >
                              取消
                            </Button>
                            <Button type="submit" size="sm" variant="danger" loading={busy}>
                              确认封禁
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pendingId !== null}
                          className="hover:text-danger"
                          onClick={() => {
                            setBanningId(row.id);
                            setReason("");
                          }}
                        >
                          <Ban aria-hidden="true" />
                          封禁账号
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Audit logs panel                              */
/* -------------------------------------------------------------------------- */

type AuditActionFilter = "ALL" | "ADMIN_*" | "VEHICLE_*" | "RESERVATION_*" | "USER_*";

const AUDIT_ACTION_FILTER_OPTIONS: ReadonlyArray<{ value: AuditActionFilter; label: string }> = [
  { value: "ALL", label: "全部动作" },
  { value: "ADMIN_*", label: "管理员操作 ADMIN_*" },
  { value: "VEHICLE_*", label: "车辆变更 VEHICLE_*" },
  { value: "RESERVATION_*", label: "预约交易 RESERVATION_*" },
  { value: "USER_*", label: "账号注册 / 权限" },
];

const AUDIT_ACTION_LABELS: Record<string, string> = {
  ADMIN_LOGIN: "管理员登录",
  ADMIN_EXPORT_CSV: "导出 CSV",
  ADMIN_BAN_USER: "封禁账号",
  ADMIN_UNBAN_USER: "解除封禁",
  ADMIN_APPROVE_VEHICLE: "审核通过车辆",
  ADMIN_REJECT_VEHICLE: "驳回车辆",
  ADMIN_OFFSHELF_VEHICLE: "强制下架车辆",
  USER_REGISTER: "用户注册",
  SELLER_ENABLED: "开通卖家身份",
  VEHICLE_CREATE: "发布车辆",
  VEHICLE_UPDATE: "编辑车辆",
  VEHICLE_DELETE: "删除车辆",
  VEHICLE_PRICE_ANOMALY_FLAGGED: "定价异常标记",
  RESERVATION_CREATE: "发起预约",
  RESERVATION_ACCEPT: "接受预约",
  RESERVATION_ACCEPTED: "接受预约",
  RESERVATION_REJECT: "拒绝预约",
  RESERVATION_CANCEL: "取消预约",
  RESERVATION_COMPLETE: "完成交割",
  RESERVATION_COMPLETED: "完成交割",
  AUTH_LOGIN: "用户登录",
  AUTH_LOGOUT: "退出登录",
  AUTH_SWITCH_ROLE: "切换视角",
};

function actionMeta(action: string): { label: string; variant: BadgeVariant } {
  const label = AUDIT_ACTION_LABELS[action] ?? action.replace(/_/g, " ").toLowerCase();
  if (/BAN_USER|REJECT|DELETE|OFFSHELF|ANOMALY/.test(action) && !/UNBAN/.test(action)) {
    return { label, variant: "danger" };
  }
  if (action.startsWith("ADMIN_")) return { label, variant: "brand" };
  if (action.startsWith("RESERVATION_")) return { label, variant: "warning" };
  if (action.startsWith("VEHICLE_")) return { label, variant: "accent" };
  return { label, variant: "neutral" };
}

function formatMetaValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value.length > 48 ? `${value.slice(0, 48)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    const json = JSON.stringify(value);
    return json.length > 48 ? `${json.slice(0, 48)}…` : json;
  } catch {
    return "[object]";
  }
}

function MetadataSummary({ metadata }: { metadata: Record<string, unknown> | null }) {
  const entries = metadata ? Object.entries(metadata) : [];
  if (entries.length === 0) return <span className="text-xs text-muted">—</span>;
  const shown = entries.slice(0, 4);
  return (
    <dl
      className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs leading-relaxed"
      title={JSON.stringify(metadata, null, 2)}
    >
      {shown.map(([k, v]) => (
        <div key={k} className="flex min-w-0 gap-1">
          <dt className="text-muted">{k}</dt>
          <dd className="truncate font-mono text-ink tabular-nums">{formatMetaValue(v)}</dd>
        </div>
      ))}
      {entries.length > shown.length ? (
        <div className="text-muted">+{entries.length - shown.length} 项</div>
      ) : null}
    </dl>
  );
}

export function AdminAuditLogsPanel() {
  const [q, setQ] = useState("");
  const [action, setAction] = useState<AuditActionFilter>("ALL");
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const url = buildQuery("/api/v1/admin/audit-logs", { q, action, page, pageSize: PAGE_SIZE });
  const list = useAdminList<AdminAuditLogRowDto>(url, reloadToken);
  const items = list.data?.items ?? [];
  const cols = 5;

  return (
    <PanelShell
      title="审计日志"
      description="记录登录、发布、预约、审核、封禁与导出等关键操作，按时间倒序（北京时间）。日志只读，不可修改。"
      toolbar={
        <>
          <SearchBox
            id="admin-audit-q"
            placeholder="搜索操作人、动作或目标 ID"
            initial={q}
            onSubmit={(next) => {
              setQ(next);
              setPage(1);
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <FilterSelect
              label="动作"
              value={action}
              options={AUDIT_ACTION_FILTER_OPTIONS}
              onChange={(v) => {
                setAction(v);
                setPage(1);
              }}
            />
            <Button variant="ghost" size="sm" onClick={() => setReloadToken((t) => t + 1)}>
              刷新
            </Button>
          </div>
        </>
      }
      feedback={null}
      onDismissFeedback={() => undefined}
      loading={list.loading}
      error={list.error}
      onRetry={() => setReloadToken((t) => t + 1)}
      footer={<Pagination data={list.data} loading={list.loading} onPage={setPage} />}
    >
      <div className="overflow-x-auto border-t border-border/70">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="bg-canvas text-xs font-medium text-muted">
            <tr className="h-10 text-left">
              <th scope="col" className={cn(thClass, "pl-5")}>时间</th>
              <th scope="col" className={thClass}>操作人</th>
              <th scope="col" className={thClass}>动作</th>
              <th scope="col" className={thClass}>目标</th>
              <th scope="col" className={cn(thClass, "pr-5")}>元数据</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.data === null && list.loading ? (
              <TableSkeletonRows cols={cols} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={cols}>
                  <EmptyState
                    size="compact"
                    icon={FileSearch}
                    title="没有符合条件的审计记录"
                    description="调整搜索关键字或动作类型后再试。"
                  />
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const meta = actionMeta(row.action);
                return (
                  <tr key={row.id} className="align-top hover:bg-canvas">
                    <td className="px-3 py-2.5 pl-5 text-xs whitespace-nowrap text-muted tabular-nums">
                      {formatDateTimeShanghai(row.createdAt)}
                    </td>
                    <td className="max-w-56 px-3 py-2.5">
                      {row.actorId ? (
                        <>
                          <p className="flex items-center gap-1.5">
                            <span className="truncate text-ink">{row.actorName ?? "未知用户"}</span>
                            {row.actorRole ? <RoleBadge role={row.actorRole} /> : null}
                          </p>
                          <p className="truncate text-xs text-muted">{row.actorEmail ?? row.actorId}</p>
                        </>
                      ) : (
                        <span className="text-xs text-muted">系统 / 匿名</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <p className="mt-1 font-mono text-[11px] text-muted">{row.action}</p>
                    </td>
                    <td className="max-w-56 px-3 py-2.5 font-mono text-xs text-muted">
                      <span className="break-all">
                        {row.targetType}
                        {row.targetId ? `:${row.targetId}` : ""}
                      </span>
                    </td>
                    <td className="max-w-96 px-3 py-2.5 pr-5">
                      <MetadataSummary metadata={row.metadata} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </PanelShell>
  );
}
