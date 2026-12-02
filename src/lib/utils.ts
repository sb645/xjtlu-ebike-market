import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind utility classes cleanly without conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const DEFAULT_MASK = "**";
const ALLOWED_ROLE_TAGS = new Set(["教职工", "本科生", "硕士生", "博士生", "校友", "学生"]);
const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escape untrusted text before interpolating into HTML strings (e.g. chart tooltips). */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Mask a user's real display name for public / pre-unlock views while keeping
 * only allowlisted trailing role tags such as `（教职工）`.
 * Examples: `周明（教职工）` -> `周**（教职工）`, `陈思远` -> `陈**`, `李` -> `**`.
 */
export function maskDisplayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return DEFAULT_MASK;

  const match = trimmed.match(/^(.*?)\s*([（(])([^）)]+)([）)])$/);
  const tagText = match?.[3]?.trim() ?? "";
  const isAllowedTag = match !== null && ALLOWED_ROLE_TAGS.has(tagText);
  const base = (isAllowedTag ? match[1] : trimmed).trim();
  const suffix = isAllowedTag ? `${match[2]}${tagText}${match[4]}` : "";

  const chars = Array.from(base);
  const firstChar = chars[0];
  if (chars.length <= 1 || !firstChar || /^[（([【]/.test(firstChar)) {
    return `${DEFAULT_MASK}${suffix}`;
  }
  return `${firstChar}${DEFAULT_MASK}${suffix}`;
}

/** Format an integer RMB price for display (e.g. ¥1,680). */
export function formatPrice(amountRmb: number): string {
  const safe = Number.isFinite(amountRmb) ? Math.round(amountRmb) : 0;
  return `¥${safe.toLocaleString("zh-CN")}`;
}

/** Format a Date or ISO string in Asia/Shanghai locale. */
export function formatDateTimeShanghai(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Format a Date as YYYY-MM-DD in Asia/Shanghai timezone. */
export function formatDateKeyShanghai(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}
