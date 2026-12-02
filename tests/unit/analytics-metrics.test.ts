import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as adminAnalyticsGet } from "@/app/api/v1/analytics/admin/route";
import {
  buildAutoInsights,
  computeBoxplotStats,
  computeDeduplicatedFunnel,
  computeKpiDelta,
  computeLinearRegression,
  computeMedian,
  computePercentile,
  computeTieredPriceReference,
  zeroFillShanghaiDailySeries,
} from "@/lib/analytics/metrics";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";
import type { AgeRetentionPointDto } from "@/types/analytics";

describe("percentiles and boxplots", () => {
  it("linearly interpolates and preserves the input order", () => {
    const prices = [60, 20, 10, 30];
    expect(computePercentile([], 0.25)).toBeNull();
    expect(computePercentile([10, 20, 30, 60], 0.75)).toBe(37.5);
    expect(computeMedian(prices)).toBe(25);
    expect(prices).toEqual([60, 20, 10, 30]);
  });

  it("withholds statistics below three samples", () => {
    expect(computeBoxplotStats([1000, 1100])).toEqual({
      sampleSize: 2, insufficient: true, stats: null, medianPrice: null, avgPrice: null, outliers: [],
    });
  });

  it("uses Q1=110, median=120, Q3=130 and fences at 80 and 160", () => {
    expect(computeBoxplotStats([500, 120, 100, 130, 110])).toEqual({
      sampleSize: 5,
      insufficient: false,
      stats: [100, 110, 120, 130, 130],
      medianPrice: 120,
      avgPrice: 192,
      outliers: [500],
    });
  });

  it("keeps the whiskers ordered when an interpolated quartile lies beyond all inliers", () => {
    expect(computeBoxplotStats([0, 100, 100, 100]).stats).toEqual([75, 75, 100, 100, 100]);
  });
});

describe("least squares trend", () => {
  it("fits the line y = 85 - 2.5x over the observed age range", () => {
    expect(computeLinearRegression([{ x: 10, y: 60 }, { x: 2, y: 80 }, { x: 6, y: 70 }]))
      .toEqual({ trendLine: [[2, 80], [10, 60]], slopePerMonth: -2.5 });
  });

  it("returns no trend for one point or an unchanging x", () => {
    const empty = { trendLine: [], slopePerMonth: null };
    expect(computeLinearRegression([{ x: 1, y: 80 }])).toEqual(empty);
    expect(computeLinearRegression([{ x: 1, y: 80 }, { x: 1, y: 60 }])).toEqual(empty);
  });
});

describe("period-over-period change", () => {
  it("protects a small base and computes a percentage for a usable base", () => {
    expect(computeKpiDelta(12, 2)).toEqual({
      current: 12, previous: 2, absoluteDelta: 10, percentDelta: null, smallBase: true,
    });
    expect(computeKpiDelta(15, 10)).toEqual({
      current: 15, previous: 10, absoluteDelta: 5, percentDelta: 50, smallBase: false,
    });
    expect(computeKpiDelta(2, 6).percentDelta).toBe(-66.7);
    expect(computeKpiDelta(15, null)).toEqual({
      current: 15, previous: null, absoluteDelta: null, percentDelta: null, smallBase: false,
    });
  });
});

describe("tiered price reference", () => {
  const target = { id: "self", brand: "九号", ageMonths: 12, askingPrice: 920 };
  const self = { ...target, price: 9000 };
  const close = [
    { id: "new", brand: "九号", ageMonths: 6, price: 1200 },
    { id: "old", brand: "九号", ageMonths: 18, price: 800 },
  ];
  const sameBrand = { id: "brand", brand: "九号", ageMonths: 19, price: 1000 };
  const sameAge = { id: "age", brand: "雅迪", ageMonths: 12, price: 1000 };

  it("uses same-brand peers within six months first, omitting the listing itself", () => {
    expect(computeTieredPriceReference(target, [
      self, ...close, sameBrand, { ...sameAge, brand: target.brand },
    ])).toEqual({
      sampleSize: 3, tier: "BRAND_AGE",
      medianPrice: 1000, q1Price: 900, q3Price: 1100, minPrice: 800, maxPrice: 1200,
      diffPercent: -8, label: "GREAT_DEAL", peerPrices: [800, 1000, 1200],
    });
  });

  it("falls back to the same brand before the cross-brand age band", () => {
    const result = computeTieredPriceReference(
      { ...target, askingPrice: 1120 },
      [self, ...close, sameBrand, { ...sameAge, price: 1700 }],
    );
    expect(result).toMatchObject({ tier: "BRAND_ONLY", sampleSize: 3, diffPercent: 12, label: "ABOVE_MARKET" });
    expect(result.peerPrices).toEqual([800, 1000, 1200]);
  });

  it("falls back to similar ages across brands", () => {
    expect(computeTieredPriceReference({ ...target, askingPrice: 1000 }, [self, ...close, sameAge]))
      .toMatchObject({ tier: "AGE_BAND", sampleSize: 3, diffPercent: 0, label: "FAIR" });
  });

  it("counts only other listings when none of the groups reach three samples", () => {
    expect(computeTieredPriceReference(target, [self, ...close])).toEqual({
      sampleSize: 2, tier: "INSUFFICIENT", label: "INSUFFICIENT",
      medianPrice: null, q1Price: null, q3Price: null, minPrice: null, maxPrice: null,
      diffPercent: null, peerPrices: [],
    });
  });
});

describe("Shanghai date buckets", () => {
  it("crosses Shanghai midnight before UTC midnight and fills a missing day", () => {
    const start = new Date("2026-11-29T15:59:59Z");
    const end = new Date("2026-11-30T16:00:00Z");
    const raw = new Map([
      ["2026-11-29", { listings: 2, completedDeals: 0, facilitatedGmv: 0 }],
      ["2026-12-01", { listings: 1, completedDeals: 1, facilitatedGmv: 840 }],
    ]);
    expect(zeroFillShanghaiDailySeries(start, end, raw)).toEqual([
      { date: "2026-11-29", listings: 2, completedDeals: 0, facilitatedGmv: 0 },
      { date: "2026-11-30", listings: 0, completedDeals: 0, facilitatedGmv: 0 },
      { date: "2026-12-01", listings: 1, completedDeals: 1, facilitatedGmv: 840 },
    ]);
  });
});

describe("deduplicated conversion funnel", () => {
  it("counts each visitor/listing pair by stage and excludes all seller and null-vehicle events", () => {
    const view = { eventType: "VIEW_LISTING", vehicleId: "v1", visitorKey: "user:buyer", userId: "buyer" } as const;
    const favorite = { ...view, eventType: "FAVORITE" } as const;
    const steps = computeDeduplicatedFunnel([
      view, view, { ...view, vehicleId: "v2" },
      { ...view, visitorKey: "anon:1", userId: null },
      { ...view, visitorKey: "seller", userId: "seller" },
      { ...view, vehicleId: null },
      favorite, { ...favorite, userId: "seller", visitorKey: "seller" },
      { ...view, eventType: "UNFAVORITE" },
      { ...view, eventType: "CREATE_RESERVATION" },
      { ...view, eventType: "COMPLETE_DEAL", userId: "seller" },
    ], new Map([["v1", "seller"], ["v2", "seller"]]));

    expect(steps.map(({ key, count, conversionFromPrev, conversionFromTop }) =>
      [key, count, conversionFromPrev, conversionFromTop],
    )).toEqual([
      ["VIEW", 3, null, 100],
      ["FAVORITE", 1, 33.3, 33.3],
      ["RESERVATION", 1, 100, 33.3],
      ["COMPLETED", 0, 0, 0],
    ]);
    expect(computeDeduplicatedFunnel([], new Map()).every((step) =>
      step.count === 0 && step.conversionFromPrev === null && step.conversionFromTop === null,
    )).toBe(true);
  });
});

describe("automatic insights", () => {
  it("uses younger plate samples, demand per listing, and median days in the two price cohorts", () => {
    const point = (
      index: number, ageMonths: number, retentionRate: number, licenseType: AgeRetentionPointDto["licenseType"],
    ): AgeRetentionPointDto => ({
      vehicleId: String(index), brand: "九号", model: "A30C", ageMonths, retentionRate,
      originalPrice: 1000, agreedPrice: 1000 * retentionRate, licenseType, batteryType: "LITHIUM",
    });
    const insights = buildAutoInsights({
      ageRetentionPoints: [
        point(1, 8, 0.8, "GREEN_PLATE"), point(2, 18, 0.7, "GREEN_PLATE"), point(3, 24, 0.6, "GREEN_PLATE"),
        point(4, 8, 0.6, "NO_PLATE"), point(5, 18, 0.5, "NO_PLATE"), point(6, 24, 0.4, "NO_PLATE"),
        point(7, 25, 0.3, "GREEN_PLATE"),
      ],
      campusSupplyDemand: [
        { campusZone: "WENXING", label: "文星公寓", activeSupply: 5, totalDemand: 10, reservationDemand: 5, favoriteDemand: 5, completedDeals: 2 },
        { campusZone: "WENCUI", label: "文萃公寓", activeSupply: 0, totalDemand: 3, reservationDemand: 1, favoriteDemand: 2, completedDeals: 0 },
      ],
      completedDealsWithCompetitiveRatio: [
        { priceRatio: 0.95, daysToSell: 4 }, { priceRatio: 0.9, daysToSell: 6 },
        { priceRatio: 1.05, daysToSell: 13 }, { priceRatio: 1.12, daysToSell: 15 },
        { priceRatio: 1, daysToSell: 100 },
      ],
      pendingAnomalyCount: 2,
    });
    expect(insights).toMatchObject([
      { sampleSize: 6, metricHighlight: "+20.0 个百分点" },
      { sampleSize: 3, metricHighlight: "3.0 倍", summary: expect.stringContaining("文萃公寓") },
      { sampleSize: 4, metricHighlight: "相差 9.0 天" },
      { sampleSize: 2, tone: "warning", metricHighlight: "2 辆" },
    ]);
  });
});

describe("admin analytics authorization", () => {
  it("returns 401 for a request without a session", async () => {
    const response = await adminAnalyticsGet(new NextRequest("http://localhost:3000/api/v1/analytics/admin"));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it("rejects a logged-in non-admin before any analytics read", async () => {
    await expect(getAdminDashboardAnalytics({
      userId: "seller", activeRole: "SELLER", canBuy: true, isSeller: true, isAdmin: false, status: "ACTIVE",
    }, "30d")).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
