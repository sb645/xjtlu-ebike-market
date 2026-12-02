import { Prisma } from "@prisma/client";
import {
  buildAutoInsights,
  computeBoxplotStats,
  computeDeduplicatedFunnel,
  computeKpiDelta,
  computeLinearRegression,
  computeMedian,
  computeTieredPriceReference,
  zeroFillShanghaiDailySeries,
} from "@/lib/analytics/metrics";
import { notFound } from "@/lib/api/errors";
import { assertCan, can, type AuthActor } from "@/lib/auth/policy";
import type { SessionContext } from "@/lib/auth/session";
import { BATTERY_TYPE_LABELS, LICENSE_TYPE_LABELS } from "@/lib/constants/xjtlu";
import { prisma } from "@/lib/prisma";
import { formatDateKeyShanghai } from "@/lib/utils";
import {
  readActiveUserCounts,
  readCampusSupplyDemand,
  readCompletedDeals,
  readDailyActivity,
  readFunnelEvents,
  readMarketPricePeers,
  readPendingAnomalies,
  readSellThroughCohort,
} from "@/server/repositories/analytics.repository";
import type {
  AdminDashboardDto,
  AgeRetentionPointDto,
  AnalyticsRange,
  PublicMarketInsightsDto,
  TrendPointDto,
} from "@/types/analytics";

const DAY_MS = 86_400_000;
const RANGE_DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, "90d": 90, "180d": 180 };
type CompletedDeal = Awaited<ReturnType<typeof readCompletedDeals>>[number];

function daysToSell({ completedAt, vehicle }: CompletedDeal) {
  if (!completedAt || completedAt < vehicle.createdAt) return null;
  return (completedAt.getTime() - vehicle.createdAt.getTime()) / DAY_MS;
}

function retentionPoints(deals: CompletedDeal[]): AgeRetentionPointDto[] {
  return deals.flatMap(({ vehicle, agreedPrice }) => {
    if (agreedPrice === null || vehicle.originalPrice <= 0) return [];
    return [{
      vehicleId: vehicle.id,
      brand: vehicle.brand,
      model: vehicle.model,
      ageMonths: vehicle.ageMonths,
      originalPrice: vehicle.originalPrice,
      agreedPrice,
      retentionRate: agreedPrice / vehicle.originalPrice,
      licenseType: vehicle.licenseType,
      batteryType: vehicle.batteryType,
    }];
  });
}

function brandBoxplots(peers: Awaited<ReturnType<typeof readMarketPricePeers>>) {
  const pricesByBrand = new Map<string, number[]>();
  for (const { brand, price } of peers) {
    const prices = pricesByBrand.get(brand);
    if (prices) prices.push(price);
    else pricesByBrand.set(brand, [price]);
  }
  return [...pricesByBrand]
    .sort(([a], [b]) => a.localeCompare(b, "zh-CN"))
    .map(([brand, prices]) => ({ brand, ...computeBoxplotStats(prices) }));
}

function summarizeRetention(points: AgeRetentionPointDto[]) {
  const sampleSize = points.length;
  const insufficient = sampleSize < 3;
  return {
    sampleSize,
    insufficient,
    medianRetention: insufficient ? null : computeMedian(points.map(({ retentionRate }) => retentionRate)),
    medianPrice: insufficient ? null : computeMedian(points.map(({ agreedPrice }) => agreedPrice)),
  };
}

function dealPeriodTotals(series: Iterable<{
  completedDeals: TrendPointDto["completedDeals"];
  facilitatedGmv: TrendPointDto["facilitatedGmv"];
}>) {
  let completedDeals = 0;
  let facilitatedGmv = 0;
  for (const point of series) {
    completedDeals += point.completedDeals;
    facilitatedGmv += point.facilitatedGmv;
  }
  return { completedDeals, facilitatedGmv };
}

export async function getAdminDashboardAnalytics(
  actor: AuthActor | null | undefined,
  range: AnalyticsRange,
  now = new Date(),
): Promise<AdminDashboardDto> {
  assertCan(actor, "admin:dashboard_read");
  const rangeDays = RANGE_DAYS[range];
  const today = Date.parse(`${formatDateKeyShanghai(now)}T00:00:00+08:00`);
  const start = new Date(today - (rangeDays - 1) * DAY_MS);
  const previousStart = new Date(start.getTime() - rangeDays * DAY_MS);
  const cutoff = new Date(now.getTime() - 30 * DAY_MS);
  // Shift the listing cohort so every included vehicle has had a full 30 days to sell.
  const cohortStart = new Date(start.getTime() - 30 * DAY_MS);

  return prisma.$transaction(async (db) => {
    const [daily, deals, peers, campusSupplyDemand, cohort, activeUsers, funnelSource, pendingAnomalies] =
      await Promise.all([
        readDailyActivity(db, previousStart, now),
        readCompletedDeals(db, now, start),
        readMarketPricePeers(db, now),
        readCampusSupplyDemand(db, now, start),
        readSellThroughCohort(db, cohortStart, cutoff),
        readActiveUserCounts(db, start, now),
        readFunnelEvents(db, start, now),
        readPendingAnomalies(db, now),
      ]);

    const trend = zeroFillShanghaiDailySeries(start, now, daily);
    const current = dealPeriodTotals(trend);
    const startKey = formatDateKeyShanghai(start);
    const previous = dealPeriodTotals(
      [...daily].filter(([day]) => day < startKey).map(([, point]) => point),
    );
    const points = retentionPoints(deals);
    const durations = [];
    const completedDealsWithCompetitiveRatio = [];
    for (const deal of deals) {
      const duration = daysToSell(deal);
      if (duration === null) continue;
      durations.push(duration);
      const { medianPrice } = computeTieredPriceReference(deal.vehicle, peers);
      if (medianPrice !== null && medianPrice > 0) {
        completedDealsWithCompetitiveRatio.push({
          daysToSell: duration,
          priceRatio: deal.vehicle.askingPrice / medianPrice,
        });
      }
    }

    return {
      range,
      generatedAt: now.toISOString(),
      kpis: {
        // Vehicle keeps only its current status, so a historical stock snapshot cannot be recovered.
        activeListings: computeKpiDelta(
          campusSupplyDemand.reduce((sum, item) => sum + item.activeSupply, 0),
          null,
        ),
        completedDeals: computeKpiDelta(current.completedDeals, previous.completedDeals),
        facilitatedGmv: computeKpiDelta(current.facilitatedGmv, previous.facilitatedGmv),
        medianDaysToSell: { value: computeMedian(durations), sampleSize: durations.length },
        sellThrough30dRate: {
          ...cohort,
          rate: cohort.cohortSize === 0
            ? null
            : Math.round((cohort.soldWithin30d / cohort.cohortSize) * 1000) / 10,
        },
        activeUsers,
      },
      trend,
      ageRetention: {
        points,
        sampleSize: points.length,
        ...computeLinearRegression(points.map(({ ageMonths, retentionRate }) => ({ x: ageMonths, y: retentionRate }))),
      },
      brandBoxplots: brandBoxplots(peers),
      campusSupplyDemand,
      funnel: computeDeduplicatedFunnel(funnelSource.events, funnelSource.vehicleSellerMap),
      insights: buildAutoInsights({
        ageRetentionPoints: points,
        campusSupplyDemand,
        completedDealsWithCompetitiveRatio,
        pendingAnomalyCount: pendingAnomalies.length,
      }),
      pendingAnomalies,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function getPublicMarketInsights(now = new Date()): Promise<PublicMarketInsightsDto> {
  return prisma.$transaction(async (db) => {
    const [deals, peers, campusSupplyDemand] = await Promise.all([
      readCompletedDeals(db, now),
      readMarketPricePeers(db, now),
      readCampusSupplyDemand(db, now),
    ]);
    const points = retentionPoints(deals);
    return {
      generatedAt: now.toISOString(),
      headline: {
        activeListings: campusSupplyDemand.reduce((sum, item) => sum + item.activeSupply, 0),
        completedDeals: deals.length,
        medianDealPrice: computeMedian(deals.flatMap(({ agreedPrice }) => agreedPrice === null ? [] : [agreedPrice])),
        medianDaysToSell: computeMedian(deals.map(daysToSell).filter((days) => days !== null)),
      },
      brandBoxplots: brandBoxplots(peers),
      campusSupplyDemand,
      licenseRetention: Object.entries(LICENSE_TYPE_LABELS).map(([type, label]) => ({
        licenseType: type as keyof typeof LICENSE_TYPE_LABELS,
        label,
        ...summarizeRetention(points.filter(({ licenseType }) => licenseType === type)),
      })),
      batteryRetention: Object.entries(BATTERY_TYPE_LABELS).map(([type, label]) => ({
        batteryType: type as keyof typeof BATTERY_TYPE_LABELS,
        label,
        ...summarizeRetention(points.filter(({ batteryType }) => batteryType === type)),
      })),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function recordVehicleView(input: {
  vehicleId: string;
  session: SessionContext | null;
  visitorKey: string;
}): Promise<{ recorded: boolean }> {
  const { vehicleId, session, visitorKey } = input;
  const viewerId = session?.user.id;
  const canModerate = can(session?.actor, "admin:moderate_vehicle");
  return prisma.$transaction(async (db) => {
    const vehicle = await db.vehicle.findFirst({
      where: {
        id: vehicleId,
        deletedAt: null,
        ...(!canModerate && {
          OR: [
            { moderationStatus: "APPROVED" },
            ...(viewerId ? [{ sellerId: viewerId }] : []),
          ],
        }),
      },
      select: { sellerId: true },
    });
    if (!vehicle) throw notFound();
    if (session?.user.id === vehicle.sellerId) return { recorded: false };

    // Serialize the check and insert for concurrent requests for the same visitor and listing.
    const lockKey = JSON.stringify(["VIEW_LISTING", visitorKey, vehicleId]);
    await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

    const createdAt = new Date();
    const recent = await db.analyticsEvent.findFirst({
      where: {
        vehicleId,
        visitorKey,
        eventType: "VIEW_LISTING",
        createdAt: { gte: new Date(createdAt.getTime() - 30 * 60_000) },
      },
      select: { id: true },
    });
    if (recent) return { recorded: false };

    await db.analyticsEvent.create({
      data: { vehicleId, visitorKey, eventType: "VIEW_LISTING", userId: session?.user.id, createdAt },
    });
    return { recorded: true };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
