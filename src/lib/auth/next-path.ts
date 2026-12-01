/**
 * Browser-safe helper to sanitize post-login `next` redirect targets.
 * Only permits same-origin relative paths starting with a single `/`.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (!next || typeof next !== "string") {
    return fallback;
  }

  // Reject control characters or backslashes that browsers may normalize weirdly.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) {
    return fallback;
  }

  if (!next.startsWith("/") || next.startsWith("//")) {
    return fallback;
  }

  try {
    const parsed = new URL(next, "https://xjtlu.local");
    if (parsed.origin !== "https://xjtlu.local") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
