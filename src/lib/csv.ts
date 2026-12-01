const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escape a CSV cell value and prevent spreadsheet formula injection (CWE-1236).
 */
export function sanitizeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

/**
 * Serialize headers and rows to RFC 4180 CSV with UTF-8 BOM for clean Excel Chinese rendering.
 */
export function toCsvWithBom(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}
