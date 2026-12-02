import { describe, expect, it } from "vitest";
import {
  computeBoxplotStats,
  computeDeduplicatedFunnel,
  computeKpiDelta,
  computeLinearRegression,
  computeTieredPriceReference,
  zeroFillShanghaiDailySeries,
} from "@/lib/analytics/metrics";
import { toCsvWithBom } from "@/lib/csv";
import { formatDateKeyShanghai } from "@/lib/utils";

describe("hand-calculated analytics accuracy", () => {
  it("uses interpolated quartiles and excludes an outlier from the whiskers", () => {
    // Q1 = 25, Q3 = 75, and the upper fence is 150.
    expect(computeBoxplotStats([200, 20, 80, 40, 60, 0])).toEqual({
      sampleSize: 6,
      insufficient: false,
      stats: [0, 25, 50, 75, 80],
      medianPrice: 50,
      avgPrice: 400 / 6,
      outliers: [200],
    });
  });

  it("fits noncollinear samples with covariance numerator -4 and variance numerator 8", () => {
    const points = [{ x: 2, y: 4 }, { x: 4, y: 1 }, { x: 0, y: 3 }];
    expect(computeLinearRegression(points)).toEqual({
      slopePerMonth: -0.5,
      trendLine: [[0, 3.67], [4, 1.67]],
    });
  });

  it("deduplicates visitor/listing pairs at each stage and excludes seller self-views", () => {
    const view = { eventType: "VIEW_LISTING", vehicleId: "one", visitorKey: "buyer", userId: "buyer" } as const;
    const reservation = { ...view, eventType: "CREATE_RESERVATION" } as const;
    const steps = computeDeduplicatedFunnel([
      view, view,
      { ...view, vehicleId: "two" },
      { ...view, userId: null, visitorKey: "anonymous" },
      { ...view, userId: null, visitorKey: "anonymous" },
      { ...view, userId: "seller", visitorKey: "seller" },
      { ...view, eventType: "FAVORITE" },
      reservation, reservation,
      { ...view, eventType: "COMPLETE_DEAL" },
    ], new Map([["one", "seller"], ["two", "seller"]]));

    expect(steps.map(({ count, conversionFromPrev, conversionFromTop }) =>
      [count, conversionFromPrev, conversionFromTop],
    )).toEqual([[3, null, 100], [1, 33.3, 33.3], [1, 100, 33.3], [1, 100, 33.3]]);
  });

  it("starts reporting percent changes at a previous base of five", () => {
    expect(computeKpiDelta(7, 4)).toEqual({
      current: 7, previous: 4, absoluteDelta: 3, percentDelta: null, smallBase: true,
    });
    expect(computeKpiDelta(7, 5)).toEqual({
      current: 7, previous: 5, absoluteDelta: 2, percentDelta: 40, smallBase: false,
    });
  });

  it("places 23:30 UTC on the next Shanghai day and fills the missing Shanghai day", () => {
    const start = new Date("2026-11-29T10:00:00.000Z");
    const end = new Date("2026-11-30T23:30:00.000Z");
    const deal = { listings: 1, completedDeals: 1, facilitatedGmv: 2450 };
    expect(formatDateKeyShanghai(end)).toBe("2026-12-01");
    expect(zeroFillShanghaiDailySeries(start, end, new Map([[formatDateKeyShanghai(end), deal]]))).toEqual([
      { date: "2026-11-29", listings: 0, completedDeals: 0, facilitatedGmv: 0 },
      { date: "2026-11-30", listings: 0, completedDeals: 0, facilitatedGmv: 0 },
      { date: "2026-12-01", ...deal },
    ]);
  });

  it("uses same-age peers across brands when the same-brand sample is too small", () => {
    const target = { id: "own", brand: "A", ageMonths: 12, askingPrice: 1650 };
    expect(computeTieredPriceReference(target, [
      { ...target, price: 10_000 },
      { id: "a", brand: "A", ageMonths: 6, price: 1000 },
      { id: "b", brand: "B", ageMonths: 12, price: 1500 },
      { id: "c", brand: "C", ageMonths: 18, price: 2000 },
      { id: "outside", brand: "C", ageMonths: 19, price: 9000 },
    ])).toEqual({
      tier: "AGE_BAND", sampleSize: 3, medianPrice: 1500, diffPercent: 10, label: "FAIR",
      q1Price: 1250, q3Price: 1750, minPrice: 1000, maxPrice: 2000, peerPrices: [1000, 1500, 2000],
    });
  });

  it("emits a UTF-8 BOM and neutralizes formula prefixes in the serialized cells", () => {
    const csv = toCsvWithBom(["标题", "备注"], [
      ["=1", 'quoted "text", here'], ["+1", null], ["-1", null], ["@SUM(A1)", null], ["\t=1", null],
    ]);
    expect(Buffer.from(csv).subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(csv).toBe("\uFEFF标题,备注\r\n'=1,\"quoted \"\"text\"\", here\"\r\n'+1,\r\n'-1,\r\n'@SUM(A1),\r\n'\t=1,");
  });
});
