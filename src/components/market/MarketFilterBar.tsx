"use client";

import type { BatteryType, CampusZone, LicenseType } from "@prisma/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  Button,
  buttonVariants,
  FieldError,
  focusRingClass,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_ZONE_LABELS,
  LICENSE_TYPE_LABELS,
} from "@/lib/constants/xjtlu";
import { cn, formatPrice } from "@/lib/utils";
import type { MarketListResult, MarketSortOption } from "@/types/market";

type AppliedFilters = MarketListResult["appliedFilters"];

/** Everything that may appear in the market-hall URL (page size stays server-side). */
type MarketUrlState = Omit<AppliedFilters, "pageSize">;

const SORT_OPTIONS: ReadonlyArray<{ value: MarketSortOption; label: string }> = [
  { value: "newest", label: "最新发布" },
  { value: "price_asc", label: "价格从低到高" },
  { value: "price_desc", label: "价格从高到低" },
  { value: "range_desc", label: "续航从高到低" },
];

const DEFAULT_SORT: MarketSortOption = "newest";

/** Serialise filters to `/?…`, omitting defaults so shared links stay short. */
function buildMarketHref(state: MarketUrlState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.brand) params.set("brand", state.brand);
  if (state.campusZone) params.set("campusZone", state.campusZone);
  if (state.licenseType) params.set("licenseType", state.licenseType);
  if (state.batteryType) params.set("batteryType", state.batteryType);
  if (state.minPrice !== undefined) params.set("minPrice", String(state.minPrice));
  if (state.maxPrice !== undefined) params.set("maxPrice", String(state.maxPrice));
  if (state.includeReserved) params.set("includeReserved", "true");
  if (state.sort && state.sort !== DEFAULT_SORT) params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

function toUrlState(applied: AppliedFilters): MarketUrlState {
  const { pageSize: _pageSize, ...rest } = applied;
  void _pageSize;
  return rest;
}

function parsePriceDraft(value: string): number | undefined | "invalid" {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^\d{1,6}$/.test(trimmed)) return "invalid";
  return Number.parseInt(trimmed, 10);
}

function formatPriceChip(min?: number, max?: number): string {
  if (min !== undefined && max !== undefined) return `${formatPrice(min)} – ${formatPrice(max)}`;
  if (min !== undefined) return `≥ ${formatPrice(min)}`;
  return `≤ ${formatPrice(max ?? 0)}`;
}

/* -------------------------------------------------------------------------- */
/*                                 Filter bar                                 */
/* -------------------------------------------------------------------------- */

export interface MarketFilterBarProps {
  applied: AppliedFilters;
  availableBrands: string[];
  total: number;
}

/**
 * URL-driven filter bar. Every change is a `router.push("/?…")`, so the RSC
 * page re-renders on the server and filters survive refresh, sharing and Back.
 * Remount it with `key={JSON.stringify(applied)}` so drafts resync on navigation.
 */
export function MarketFilterBar({ applied, availableBrands, total }: MarketFilterBarProps) {
  const router = useRouter();
  const ids = useId();
  const [isPending, startTransition] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [qDraft, setQDraft] = useState(applied.q ?? "");
  const [minDraft, setMinDraft] = useState(applied.minPrice?.toString() ?? "");
  const [maxDraft, setMaxDraft] = useState(applied.maxPrice?.toString() ?? "");
  const [priceError, setPriceError] = useState<string | null>(null);

  const current = toUrlState(applied);

  function navigate(patch: Partial<MarketUrlState>) {
    const next: MarketUrlState = { ...current, page: 1, ...patch };
    startTransition(() => {
      router.push(buildMarketHref(next), { scroll: false });
    });
  }

  /** Read the free-text drafts (keyword + price) and validate the price range. */
  function readDrafts(): Partial<MarketUrlState> | null {
    const min = parsePriceDraft(minDraft);
    const max = parsePriceDraft(maxDraft);
    if (min === "invalid" || max === "invalid") {
      setPriceError("价格请输入 0–999999 之间的整数（元）");
      return null;
    }
    if (min !== undefined && max !== undefined && min > max) {
      setPriceError("最低价不能高于最高价");
      return null;
    }
    setPriceError(null);
    return { q: qDraft.trim() || undefined, minPrice: min, maxPrice: max };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const drafts = readDrafts();
    if (drafts) navigate(drafts);
  }

  /** Selects apply immediately, carrying any valid pending text drafts along. */
  function applySelect(patch: Partial<MarketUrlState>) {
    const drafts = readDrafts();
    navigate({ ...(drafts ?? {}), ...patch });
  }

  const chips: Array<{ key: string; label: string; remove: Partial<MarketUrlState> }> = [];
  if (applied.q) chips.push({ key: "q", label: `关键词：${applied.q}`, remove: { q: undefined } });
  if (applied.brand) chips.push({ key: "brand", label: `品牌：${applied.brand}`, remove: { brand: undefined } });
  if (applied.campusZone)
    chips.push({
      key: "campusZone",
      label: CAMPUS_ZONE_LABELS[applied.campusZone],
      remove: { campusZone: undefined },
    });
  if (applied.licenseType)
    chips.push({
      key: "licenseType",
      label: LICENSE_TYPE_LABELS[applied.licenseType],
      remove: { licenseType: undefined },
    });
  if (applied.batteryType)
    chips.push({
      key: "batteryType",
      label: BATTERY_TYPE_LABELS[applied.batteryType],
      remove: { batteryType: undefined },
    });
  if (applied.minPrice !== undefined || applied.maxPrice !== undefined)
    chips.push({
      key: "price",
      label: formatPriceChip(applied.minPrice, applied.maxPrice),
      remove: { minPrice: undefined, maxPrice: undefined },
    });
  if (applied.includeReserved)
    chips.push({ key: "includeReserved", label: "含已预订车辆", remove: { includeReserved: false } });

  const advancedCount = chips.filter((chip) => chip.key !== "q").length;
  const panelId = `${ids}-advanced`;
  const priceErrorId = `${ids}-price-error`;
  const brandOptions =
    applied.brand && !availableBrands.includes(applied.brand)
      ? [applied.brand, ...availableBrands]
      : availableBrands;

  return (
    <section
      aria-label="筛选与排序"
      className="relative rounded-2xl border border-border/90 bg-white/80 shadow-[0_1px_2px_rgba(1,5,68,0.04),0_16px_40px_-28px_rgba(1,5,68,0.35)] backdrop-blur-xl"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 -top-px h-px bg-gradient-to-r from-transparent via-orchid/50 to-transparent"
      />
      <form onSubmit={handleSubmit} noValidate>
        {/* Row 1 — keyword + sort */}
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-iris/70"
              />
              <Input
                type="search"
                name="q"
                value={qDraft}
                onChange={(event) => setQDraft(event.target.value)}
                placeholder="搜索品牌、型号或标题，如「九号 F90M」"
                aria-label="关键词搜索"
                maxLength={60}
                className="h-11 rounded-xl bg-white pl-10 text-[15px] sm:text-sm"
              />
            </div>
            <Button type="submit" variant="primary" className="h-11 rounded-xl px-5" disabled={isPending}>
              搜索
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-11 rounded-xl lg:hidden"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setExpanded((open) => !open)}
            >
              <SlidersHorizontal aria-hidden="true" />
              筛选
              {advancedCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-brand to-iris px-1.5 text-[11px] leading-5 text-white tabular-nums">
                  {advancedCount}
                </span>
              ) : null}
            </Button>
            <label htmlFor={`${ids}-sort`} className="sr-only">
              排序方式
            </label>
            <div className="w-full min-w-40 sm:w-44">
              <Select
                className="h-11 rounded-xl"
                id={`${ids}-sort`}
                value={applied.sort}
                onChange={(event) => applySelect({ sort: event.target.value as MarketSortOption })}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {/* Row 2 — structured filters (collapsible on small screens) */}
        <div
          id={panelId}
          className={cn(
            "border-t border-border/70 px-4 py-4",
            expanded ? "block" : "hidden lg:block",
          )}
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)]">
            <FilterField label="品牌" htmlFor={`${ids}-brand`}>
              <Select
                id={`${ids}-brand`}
                value={applied.brand ?? ""}
                onChange={(event) => applySelect({ brand: event.target.value || undefined })}
              >
                <option value="">全部品牌</option>
                {brandOptions.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </Select>
            </FilterField>

            <FilterField label="交割校区" htmlFor={`${ids}-campus`}>
              <Select
                id={`${ids}-campus`}
                value={applied.campusZone ?? ""}
                onChange={(event) =>
                  applySelect({ campusZone: (event.target.value || undefined) as CampusZone | undefined })
                }
              >
                <option value="">全部校区</option>
                {(Object.keys(CAMPUS_ZONE_LABELS) as CampusZone[]).map((zone) => (
                  <option key={zone} value={zone}>
                    {CAMPUS_ZONE_LABELS[zone]}
                  </option>
                ))}
              </Select>
            </FilterField>

            <FilterField label="牌照类型" htmlFor={`${ids}-license`}>
              <Select
                id={`${ids}-license`}
                value={applied.licenseType ?? ""}
                onChange={(event) =>
                  applySelect({
                    licenseType: (event.target.value || undefined) as LicenseType | undefined,
                  })
                }
              >
                <option value="">全部牌照</option>
                {(Object.keys(LICENSE_TYPE_LABELS) as LicenseType[]).map((type) => (
                  <option key={type} value={type}>
                    {LICENSE_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </FilterField>

            <FilterField label="电池类型" htmlFor={`${ids}-battery`}>
              <Select
                id={`${ids}-battery`}
                value={applied.batteryType ?? ""}
                onChange={(event) =>
                  applySelect({
                    batteryType: (event.target.value || undefined) as BatteryType | undefined,
                  })
                }
              >
                <option value="">全部电池</option>
                {(Object.keys(BATTERY_TYPE_LABELS) as BatteryType[]).map((type) => (
                  <option key={type} value={type}>
                    {BATTERY_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </FilterField>

            <fieldset className="col-span-2 flex min-w-0 flex-col gap-1.5 md:col-span-2 lg:col-span-1">
              <legend className="mb-1.5 text-xs font-medium text-muted">价格区间（元）</legend>
              <div className="flex items-center gap-2">
                <Input
                  inputMode="numeric"
                  value={minDraft}
                  onChange={(event) => setMinDraft(event.target.value)}
                  placeholder="最低"
                  aria-label="最低价格"
                  aria-invalid={priceError ? "true" : undefined}
                  aria-describedby={priceError ? priceErrorId : undefined}
                  className="tabular-nums"
                />
                <span aria-hidden="true" className="text-muted">
                  –
                </span>
                <Input
                  inputMode="numeric"
                  value={maxDraft}
                  onChange={(event) => setMaxDraft(event.target.value)}
                  placeholder="最高"
                  aria-label="最高价格"
                  aria-invalid={priceError ? "true" : undefined}
                  aria-describedby={priceError ? priceErrorId : undefined}
                  className="tabular-nums"
                />
                <Button type="submit" variant="secondary" disabled={isPending}>
                  应用
                </Button>
              </div>
              <FieldError id={priceErrorId} message={priceError} />
            </fieldset>
          </div>

          <label
            className={cn(
              "mt-3 inline-flex cursor-pointer items-center gap-2 rounded-md text-sm text-ink",
              focusRingClass,
            )}
          >
            <input
              type="checkbox"
              checked={applied.includeReserved}
              onChange={(event) => applySelect({ includeReserved: event.target.checked })}
              className="size-4 rounded border-border accent-iris"
            />
            包含已预订车辆
            <span className="text-xs text-muted">（默认仅显示可预约的在售车辆）</span>
          </label>
        </div>
      </form>

      {/* Row 3 — result count + removable chips */}
      <div className="flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-border/70 bg-canvas/70 px-4 py-2.5 text-sm">
        <p className="mr-1 text-muted" aria-live="polite">
          {isPending ? (
            <span className="inline-flex items-center gap-1.5">
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-iris" />
              正在更新结果…
            </span>
          ) : (
            <>
              共 <span className="font-semibold text-ink tabular-nums">{total}</span> 辆
            </>
          )}
        </p>
        <AnimatePresence mode="popLayout">
          {chips.map((chip, index) => (
            <motion.button
              key={chip.key}
              layout
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ ...SPRING_SNAPPY, delay: index * 0.03 }}
              type="button"
              onClick={() => navigate(chip.remove)}
              disabled={isPending}
              aria-label={`移除筛选：${chip.label}`}
              className={cn(
                "group inline-flex h-7 items-center gap-1 rounded-full border border-iris/20 bg-white px-2.5 text-xs font-medium text-brand tabular-nums shadow-[0_1px_2px_rgba(1,5,68,0.06)] transition-colors hover:border-orchid/40 hover:bg-orchid/[0.06] disabled:opacity-60",
                focusRingClass,
              )}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-gradient-to-br from-orchid to-iris" />
              {chip.label}
              <X aria-hidden="true" className="size-3 text-muted transition-colors group-hover:text-orchid-strong" />
            </motion.button>
          ))}
        </AnimatePresence>
        {chips.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            disabled={isPending}
            onClick={() => {
              setQDraft("");
              setMinDraft("");
              setMaxDraft("");
              setPriceError(null);
              startTransition(() => router.push(buildMarketHref({ ...current, ...CLEARED }), { scroll: false }));
            }}
          >
            <RotateCcw aria-hidden="true" />
            清空筛选
          </Button>
        ) : null}
      </div>
    </section>
  );
}

const CLEARED: Partial<MarketUrlState> = {
  q: undefined,
  brand: undefined,
  campusZone: undefined,
  licenseType: undefined,
  batteryType: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  includeReserved: false,
  page: 1,
};

function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs font-medium text-muted">
        {label}
      </Label>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Pagination                                 */
/* -------------------------------------------------------------------------- */

/** 1 … 4 5 6 … 12 — always shows first/last and a ±1 window around the current page. */
function pageWindow(page: number, totalPages: number): Array<number | "gap"> {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];
  sorted.forEach((p, index) => {
    const prev = sorted[index - 1];
    if (prev !== undefined && p - prev > 1) result.push("gap");
    result.push(p);
  });
  return result;
}

export interface MarketPaginationProps {
  applied: AppliedFilters;
  totalPages: number;
}

/** Plain links (no client state) so every page of results is crawlable and shareable. */
export function MarketPagination({ applied, totalPages }: MarketPaginationProps) {
  if (totalPages <= 1) return null;
  const state = toUrlState(applied);
  const page = Math.min(Math.max(applied.page, 1), totalPages);
  const hrefFor = (target: number) => buildMarketHref({ ...state, page: target });
  const navButton = buttonVariants({ variant: "outline", size: "md" });

  return (
    <nav aria-label="分页导航" className="flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={navButton} rel="prev">
          <ChevronLeft aria-hidden="true" />
          上一页
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(navButton, "pointer-events-none opacity-50")}>
          <ChevronLeft aria-hidden="true" />
          上一页
        </span>
      )}

      <ol className="flex items-center gap-1">
        {pageWindow(page, totalPages).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className="px-1 text-sm text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={hrefFor(item)}
                aria-current={item === page ? "page" : undefined}
                aria-label={`第 ${item} 页`}
                className={cn(
                  "inline-flex size-10 items-center justify-center rounded-xl text-sm font-medium tabular-nums transition-colors",
                  focusRingClass,
                  item === page
                    ? "bg-[linear-gradient(180deg,#121a78_0%,#010544_100%)] text-white shadow-[0_6px_16px_-8px_rgba(1,5,68,0.7)]"
                    : "text-ink hover:bg-surface hover:ring-1 hover:ring-border",
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ol>

      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={navButton} rel="next">
          下一页
          <ChevronRight aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={cn(navButton, "pointer-events-none opacity-50")}>
          下一页
          <ChevronRight aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
