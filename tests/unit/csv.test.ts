import { describe, expect, it } from "vitest";
import { sanitizeCsvCell, toCsvWithBom } from "@/lib/csv";

describe("CSV export sanitization", () => {
  it("neutralizes spreadsheet formula injection prefixes", () => {
    expect(sanitizeCsvCell("=1+1")).toBe("'=1+1");
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell("\t=cmd")).toBe("'\t=cmd");
    expect(sanitizeCsvCell("=1+1,2")).toBe("\"'=1+1,2\"");
  });

  it("escapes quotes, commas, newlines and prepends UTF-8 BOM", () => {
    const csv = toCsvWithBom(
      ["车辆标题", "成交价（元）", "备注"],
      [
        ['九号 "F90M", 九成新', 2400, "=HYPERLINK(\"http://evil\")"],
        ["雅迪 DE2\n带绿牌", 1350, null],
      ],
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"九号 ""F90M"", 九成新",2400,"\'=HYPERLINK(""http://evil"")"');
    expect(csv).toContain('"雅迪 DE2\n带绿牌",1350,');
    expect(csv.includes("\r\n")).toBe(true);
  });
});
