"use client";

import type { BatteryType, CampusZone, LicenseType } from "@prisma/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { Button, buttonVariants, FieldError, focusRingClass } from "@/components/ui";
import { SPRING_SNAPPY } from "@/components/motion/MotionPrimitives";
import {
  BATTERY_TYPE_LABELS,
  CAMPUS_KEYS,
  CAMPUS_ZONE_FULL_LABELS,
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
  LICENSE_TYPE_LABELS,
  type CampusKey,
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
  else if (state.campus) params.set("campus", state.campus);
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
/*                               Dock vocabulary                              */
/* -------------------------------------------------------------------------- */

/** One pill language for every refine control: hairline when idle, Iris tint when applied. */
const PILL_BASE =
  "h-10 rounded-full border bg-white text-[13px] font-medium transition-[border-color,background-color,color,box-shadow] duration-200 ease-out lg:h-9";
const PILL_IDLE = "border-border text-ink/80 hover:border-iris/30 hover:text-ink";
const PILL_ON = "border-iris/40 bg-iris/[0.05] text-brand hover:border-iris/60";
/** Same Orchid halo + Iris border focus treatment as the shared form fields. */
const FIELD_FOCUS =
  "focus-visible:border-iris/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orchid/15";
const PRICE_INPUT =
  "h-full w-full min-w-0 flex-1 bg-transparent px-1.5 text-center text-base text-ink tabular-nums caret-iris outline-none placeholder:font-normal placeholder:text-muted/85 lg:w-[3.75rem] lg:flex-none lg:text-[13px]";

interface PillSelectProps extends Omit<ComponentProps<"select">, "id"> {
  id: string;
  /** Accessible name; visually hidden because the pill shows the current value. */
  label: string;
  /** A non-default value is applied. */
  active?: boolean;
  /** Optional leading glyph (sort). Without one, an applied pill shows the brand dot. */
  icon?: LucideIcon;
}

/**
 * Native `<select>` dressed as a pill: real combobox semantics, OS pickers on
 * touch, zero JS. Sizes to its current value where `field-sizing` is supported.
 */
function PillSelect({
  id,
  label,
  active = false,
  icon: Icon,
  className,
  children,
  ...props
}: PillSelectProps) {
  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      {Icon ? (
        <Icon
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2",
            active ? "text-iris" : "text-muted",
          )}
        />
      ) : active ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-1.5 -translate-y-1/2 rounded-full bg-gradient-to-br from-orchid to-iris"
        />
      ) : null}
      <select
        id={id}
        className={cn(
          PILL_BASE,
          active ? PILL_ON : PILL_IDLE,
          FIELD_FOCUS,
          "w-full cursor-pointer appearance-none truncate pr-8 disabled:cursor-not-allowed disabled:opacity-60",
          Icon ? "pl-8" : active ? "pl-7" : "pl-3.5",
          "lg:w-auto lg:max-w-[12rem] lg:[field-sizing:content]",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2",
          active ? "text-iris" : "text-muted",
        )}
      />
    </div>
  );
}

/** Group separator. Shown from xl only, where the strip fits on one line, so a wrap never strands it. */
function DockDivider() {
  return <span aria-hidden="true" className="mx-1 hidden h-5 w-px shrink-0 bg-border xl:block" />;
}

/* -------------------------------------------------------------------------- */
/*                                 Filter dock                                */
/* -------------------------------------------------------------------------- */

export interface MarketFilterBarProps {
  applied: AppliedFilters;
  availableBrands: string[];
  total: number;
}

/**
 * URL-driven filter dock: a command row (keyword · count · sort) over a single
 * strip of pill filters. Every change is a `router.push("/?…")`, so the RSC page
 * re-renders on the server and filters survive refresh, sharing and Back.
 * Remount it with `key={JSON.stringify(applied)}` so drafts resync on navigation;
 * until then the controls show the requested state optimistically.
 */
export function MarketFilterBar({ applied, availableBrands, total }: MarketFilterBarProps) {
  const router = useRouter();
  const ids = useId();
  const [isPending, startTransition] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [requested, setRequested] = useState<MarketUrlState>(() => toUrlState(applied));
  const [qDraft, setQDraft] = useState(applied.q ?? "");
  const [minDraft, setMinDraft] = useState(applied.minPrice?.toString() ?? "");
  const [maxDraft, setMaxDraft] = useState(applied.maxPrice?.toString() ?? "");
  const [priceError, setPriceError] = useState<string | null>(null);

  function navigate(patch: Partial<MarketUrlState>) {
    const next: MarketUrlState = { ...requested, page: 1, ...patch };
    setRequested(next);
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

  function clearAll() {
    setQDraft("");
    setMinDraft("");
    setMaxDraft("");
    setPriceError(null);
    navigate(CLEARED);
  }

  const chips: Array<{ key: string; label: string; remove: Partial<MarketUrlState> }> = [];
  if (applied.q) chips.push({ key: "q", label: `关键词：${applied.q}`, remove: { q: undefined } });
  if (applied.brand) chips.push({ key: "brand", label: `品牌：${applied.brand}`, remove: { brand: undefined } });
  if (applied.campusZone)
    chips.push({
      key: "campusZone",
      label: CAMPUS_ZONE_FULL_LABELS[applied.campusZone],
      remove: { campusZone: undefined, campus: undefined },
    });
  else if (applied.campus)
    chips.push({
      key: "campus",
      label: applied.campus === "SUZHOU" ? "苏州校区（全部）" : "太仓校区",
      remove: { campus: undefined, campusZone: undefined },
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
  const panelId = `${ids}-refine`;
  const priceErrorId = `${ids}-price-error`;
  const brandOptions =
    requested.brand && !availableBrands.includes(requested.brand)
      ? [requested.brand, ...availableBrands]
      : availableBrands;
  const hasPrice = requested.minPrice !== undefined || requested.maxPrice !== undefined;
  const priceDirty =
    minDraft.trim() !== (requested.minPrice?.toString() ?? "") ||
    maxDraft.trim() !== (requested.maxPrice?.toString() ?? "");

  return (
    <section
      aria-label="筛选与排序"
      className="relative rounded-2xl border border-border/80 bg-white/90 shadow-[0_1px_2px_rgba(1,5,68,0.05)] backdrop-blur-xl"
    >
      {/* Orchid top glint; while results refresh, an Iris comet runs along it. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 -top-px h-px overflow-hidden">
        <div className="size-full bg-gradient-to-r from-transparent via-orchid/50 to-transparent" />
        {isPending ? (
          <div className="absolute inset-y-0 left-0 w-1/3 animate-indeterminate bg-gradient-to-r from-transparent via-iris to-transparent motion-reduce:hidden" />
        ) : null}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {/* Row 1 — command bar: keyword search · result count · sort */}
        <div className="flex flex-wrap items-center gap-2 p-1.5 sm:flex-nowrap">
          <div
            className={cn(
              "group/search flex h-11 w-full min-w-0 items-center rounded-xl border border-transparent bg-canvas pr-1 transition-[border-color,background-color,box-shadow] duration-200 ease-out sm:w-auto sm:flex-1",
              "hover:border-border focus-within:border-iris/50 focus-within:bg-white focus-within:ring-4 focus-within:ring-orchid/15",
            )}
          >
            <Search
              aria-hidden="true"
              className="ml-3.5 size-4 shrink-0 text-muted transition-colors group-focus-within/search:text-iris"
            />
            <input
              type="search"
              name="q"
              value={qDraft}
              onChange={(event) => setQDraft(event.target.value)}
              placeholder="搜索品牌、型号或标题，如「九号 F90M」"
              aria-label="关键词搜索"
              maxLength={60}
              enterKeyHint="search"
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-ink caret-iris outline-none placeholder:text-muted/85 sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
            />
            <Button type="submit" variant="primary" className="h-9 rounded-lg px-4" disabled={isPending}>
              搜索
            </Button>
          </div>

          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setExpanded((open) => !open)}
              className={cn(
                PILL_BASE,
                expanded || advancedCount > 0 ? PILL_ON : PILL_IDLE,
                "inline-flex shrink-0 items-center gap-1.5 px-3.5 lg:hidden",
                focusRingClass,
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="size-3.5" />
              筛选
              {advancedCount > 0 ? (
                <span className="inline-flex min-w-[1.125rem] items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-[1.125rem] text-white tabular-nums">
                  {advancedCount}
                </span>
              ) : null}
            </button>

            <p
              aria-live="polite"
              className="ml-auto inline-flex shrink-0 items-center gap-1.5 px-1.5 text-[13px] whitespace-nowrap text-muted sm:ml-0"
            >
              {isPending ? (
                <>
                  <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin text-iris" />
                  更新中…
                </>
              ) : (
                <span>
                  共 <span className="font-semibold text-ink tabular-nums">{total}</span> 辆
                </span>
              )}
            </p>

            <PillSelect
              id={`${ids}-sort`}
              label="排序方式"
              icon={ArrowUpDown}
              active={requested.sort !== DEFAULT_SORT}
              className="w-auto [field-sizing:content]"
              value={requested.sort}
              onChange={(event) => applySelect({ sort: event.target.value as MarketSortOption })}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </PillSelect>
          </div>
        </div>

        {/* Row 2 — refine strip (always on from lg; a toggled sheet below it) */}
        <div
          id={panelId}
          className={cn(
            "gap-2 border-t border-border/60 p-2",
            expanded ? "grid grid-cols-2" : "hidden",
            "lg:flex lg:flex-wrap lg:items-center",
          )}
        >
          <PillSelect
            id={`${ids}-brand`}
            label="品牌"
            active={Boolean(requested.brand)}
            value={requested.brand ?? ""}
            onChange={(event) => applySelect({ brand: event.target.value || undefined })}
          >
            <option value="">全部品牌</option>
            {brandOptions.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </PillSelect>

          <PillSelect
            id={`${ids}-campus`}
            label="交割校区"
            active={Boolean(requested.campusZone || requested.campus)}
            className="lg:max-w-[13.5rem]"
            value={
              requested.campusZone ?? (requested.campus ? `CAMPUS:${requested.campus}` : "")
            }
            onChange={(event) => {
              const value = event.target.value;
              if (!value) {
                applySelect({ campus: undefined, campusZone: undefined });
              } else if (value.startsWith("CAMPUS:")) {
                applySelect({
                  campus: value.slice(7) as CampusKey,
                  campusZone: undefined,
                });
              } else {
                applySelect({
                  campus: undefined,
                  campusZone: value as CampusZone,
                });
              }
            }}
          >
            <option value="">全部校区与公寓</option>
            <optgroup label="按两大校区筛选">
              {CAMPUS_KEYS.map((key) => (
                <option key={`CAMPUS:${key}`} value={`CAMPUS:${key}`}>
                  {key === "SUZHOU" ? "苏州校区（全部）" : "太仓校区"}
                </option>
              ))}
            </optgroup>
            <optgroup label="苏州校区 · 四大公寓与教学区">
              {CAMPUS_ZONES_BY_CAMPUS.SUZHOU.map((zone) => (
                <option key={zone} value={zone}>
                  {CAMPUS_ZONE_LABELS[zone]}
                </option>
              ))}
            </optgroup>
            <optgroup label="太仓校区">
              <option value="TAICANG">太仓校区（含宿舍）</option>
            </optgroup>
          </PillSelect>

          <PillSelect
            id={`${ids}-license`}
            label="牌照类型"
            active={Boolean(requested.licenseType)}
            value={requested.licenseType ?? ""}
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
          </PillSelect>

          <PillSelect
            id={`${ids}-battery`}
            label="电池类型"
            active={Boolean(requested.batteryType)}
            value={requested.batteryType ?? ""}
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
          </PillSelect>

          <DockDivider />

          {/* Price capsule: ¥ min – max, applied together with the keyword draft */}
          <div
            role="group"
            aria-label="价格区间（元）"
            className={cn(
              PILL_BASE,
              hasPrice ? PILL_ON : PILL_IDLE,
              "col-span-2 flex min-w-0 items-center pr-1 pl-3.5",
              "focus-within:border-iris/50 focus-within:ring-4 focus-within:ring-orchid/15",
              priceError &&
                "border-danger hover:border-danger focus-within:border-danger focus-within:ring-danger/15",
            )}
          >
            <span aria-hidden="true" className={cn("shrink-0", hasPrice ? "text-iris" : "text-muted")}>
              ¥
            </span>
            <input
              inputMode="numeric"
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
              placeholder="最低"
              aria-label="最低价格"
              aria-invalid={priceError ? "true" : undefined}
              aria-describedby={priceError ? priceErrorId : undefined}
              className={PRICE_INPUT}
            />
            <span aria-hidden="true" className="shrink-0 text-muted/70">
              –
            </span>
            <input
              inputMode="numeric"
              value={maxDraft}
              onChange={(event) => setMaxDraft(event.target.value)}
              placeholder="最高"
              aria-label="最高价格"
              aria-invalid={priceError ? "true" : undefined}
              aria-describedby={priceError ? priceErrorId : undefined}
              className={PRICE_INPUT}
            />
            <button
              type="submit"
              disabled={isPending}
              className={cn(
                "ml-1 inline-flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-medium transition-[background-color,color,opacity] duration-200 disabled:opacity-50 lg:h-7",
                priceDirty
                  ? "bg-brand text-white hover:bg-brand-hover"
                  : "bg-brand/[0.06] text-brand hover:bg-brand hover:text-white",
                focusRingClass,
              )}
            >
              应用
            </button>
          </div>

          <DockDivider />

          {/* Reserved switch: a real checkbox stretched invisibly over the pill */}
          <label
            title="默认仅显示可预约的在售车辆"
            className={cn(
              PILL_BASE,
              requested.includeReserved ? PILL_ON : PILL_IDLE,
              "group relative col-span-2 inline-flex cursor-pointer items-center gap-2.5 pr-3.5 pl-2 select-none",
              "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-iris",
            )}
          >
            <input
              type="checkbox"
              checked={requested.includeReserved}
              onChange={(event) => applySelect({ includeReserved: event.target.checked })}
              className="absolute inset-0 size-full cursor-pointer appearance-none rounded-full opacity-0"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-[#dcd9ea] p-0.5 transition-colors duration-200 group-has-[input:checked]:bg-[linear-gradient(135deg,#121a78,#6d28d9)]"
            >
              <span className="size-4 rounded-full bg-white shadow-[0_1px_2px_rgba(1,5,68,0.3)] transition-transform duration-200 ease-out group-has-[input:checked]:translate-x-4" />
            </span>
            <span className="pointer-events-none">包含已预订车辆</span>
          </label>

          <FieldError id={priceErrorId} message={priceError} className="col-span-2 px-2 lg:basis-full" />
        </div>
      </form>

      {/* Applied filters — only when there is something to remove */}
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 px-2 py-2">
          <AnimatePresence mode="popLayout">
            {chips.map((chip, index) => (
              <motion.button
                key={chip.key}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ ...SPRING_SNAPPY, delay: index * 0.03 }}
                type="button"
                onClick={() => navigate(chip.remove)}
                disabled={isPending}
                aria-label={`移除筛选：${chip.label}`}
                className={cn(
                  "group inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-full border border-iris/20 bg-iris/[0.04] pr-2 pl-2.5 text-xs font-medium text-brand tabular-nums transition-colors hover:border-orchid/40 hover:bg-orchid/[0.07] disabled:opacity-60",
                  focusRingClass,
                )}
              >
                <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-gradient-to-br from-orchid to-iris" />
                <span className="truncate">{chip.label}</span>
                <X
                  aria-hidden="true"
                  className="size-3 shrink-0 text-muted transition-colors group-hover:text-orchid-strong"
                />
              </motion.button>
            ))}
          </AnimatePresence>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-7 rounded-full px-2.5"
            disabled={isPending}
            onClick={clearAll}
          >
            <RotateCcw aria-hidden="true" />
            清空筛选
          </Button>
        </div>
      ) : null}
    </section>
  );
}

const CLEARED: Partial<MarketUrlState> = {
  q: undefined,
  brand: undefined,
  campus: undefined,
  campusZone: undefined,
  licenseType: undefined,
  batteryType: undefined,
  minPrice: undefined,
  maxPrice: undefined,
  includeReserved: false,
  page: 1,
};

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
