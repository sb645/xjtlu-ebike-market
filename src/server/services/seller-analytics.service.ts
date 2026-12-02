import { Prisma } from "@prisma/client";
import { computeDeduplicatedFunnel, computeMedian, computeTieredPriceReference } from "@/lib/analytics/metrics";
import { assertCan, type AuthActor } from "@/lib/auth/policy";
import { prisma } from "@/lib/prisma";
import { formatDateKeyShanghai } from "@/lib/utils";
import { readCompletedDeals, readMarketPricePeers } from "@/server/repositories/analytics.repository";
import type { SellerDashboardDto, SellerDashboardVehicleRowDto } from "@/types/admin";

const DAY_MS = 86_400_000;
const ACTIVITY_DAYS = 30;

function daysBetween(start: Date, end: Date) {
  return (end.getTime() - start.getTime()) / DAY_MS;
}

function roundToTenth(value: number) {
  return Math.round(value * 10) / 10;
}

function medianDays(values: number[]) {
  const median = computeMedian(values);
  return median === null ? null : roundToTenth(median);
}

function viewToReservationRate(reservations: number, views: number) {
  return views > 0 ? Math.round((reservations / views) * 1000) / 10 : null;
}

export async function getSellerDashboardAnalytics(
  actor: AuthActor | null | undefined,
  now: Date = new Date(),
): Promise<SellerDashboardDto> {
  assertCan(actor, "analytics:seller_read");
  const sellerId = actor.userId;

  return prisma.$transaction(async (db) => {
    const listings = await db.vehicle.findMany({
      where: { sellerId, deletedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: {
        reservations: {
          select: { id: true, status: true, agreedPrice: true, completedAt: true },
          orderBy: [{ completedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
        },
        _count: { select: { favorites: true } },
      },
    });
    const vehicleSellerMap = new Map(listings.map(({ id }) => [id, sellerId]));
    const [sellerEvents, peers, platformDeals] = await Promise.all([
      db.analyticsEvent.findMany({
        where: { vehicleId: { in: [...vehicleSellerMap.keys()] }, createdAt: { lte: now } },
        select: { eventType: true, vehicleId: true, visitorKey: true, userId: true, createdAt: true },
      }),
      readMarketPricePeers(db, now),
      readCompletedDeals(db, now),
    ]);

    const viewsByVehicle = new Map(listings.map(({ id }) => [id, new Set<string>()]));
    const today = Date.parse(formatDateKeyShanghai(now));
    const activity = new Map<string, { views: Set<string>; reservations: number }>(
      Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
        const date = new Date(today - (ACTIVITY_DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10);
        return [date, { views: new Set<string>(), reservations: 0 }];
      }),
    );

    for (const { eventType, vehicleId, visitorKey, userId, createdAt } of sellerEvents) {
      if (vehicleId === null) continue;
      if (eventType === "VIEW_LISTING" && userId !== sellerId) {
        viewsByVehicle.get(vehicleId)?.add(visitorKey);
        activity.get(formatDateKeyShanghai(createdAt))?.views.add(`${visitorKey}\0${vehicleId}`);
      } else if (eventType === "CREATE_RESERVATION") {
        const day = activity.get(formatDateKeyShanghai(createdAt));
        if (day) day.reservations++;
      }
    }

    const sellerDurations: number[] = [];
    const vehicles = listings.map((listing): SellerDashboardVehicleRowDto => {
      const completedDeal = listing.reservations.find(({ status }) => status === "COMPLETED");
      const peerRef = computeTieredPriceReference(listing, peers);
      const viewCount = viewsByVehicle.get(listing.id)?.size ?? 0;
      const reservationCount = listing.reservations.length;
      const duration = completedDeal?.completedAt
        ? Math.max(0, daysBetween(listing.createdAt, completedDeal.completedAt))
        : null;
      if (duration !== null) sellerDurations.push(duration);

      return {
        id: listing.id,
        title: listing.title,
        brand: listing.brand,
        model: listing.model,
        askingPrice: listing.askingPrice,
        originalPrice: listing.originalPrice,
        agreedPrice: completedDeal?.agreedPrice ?? null,
        peerMedianPrice: peerRef.medianPrice,
        priceDiffPercent: peerRef.diffPercent,
        status: listing.status,
        moderationStatus: listing.moderationStatus,
        viewCount,
        favoriteCount: listing._count.favorites,
        reservationCount,
        viewToReservationRate: viewToReservationRate(reservationCount, viewCount),
        daysListed: Math.max(0, roundToTenth(daysBetween(listing.createdAt, now))),
        daysToSell: duration === null ? null : roundToTenth(duration),
        createdAt: listing.createdAt.toISOString(),
      };
    });

    const totalViews = vehicles.reduce((sum, row) => sum + row.viewCount, 0);
    const totalReservations = vehicles.reduce((sum, row) => sum + row.reservationCount, 0);
    const platformDurations = platformDeals.flatMap(({ completedAt, vehicle }) =>
      completedAt && completedAt >= vehicle.createdAt ? [daysBetween(vehicle.createdAt, completedAt)] : [],
    );

    return {
      generatedAt: now.toISOString(),
      kpis: {
        totalListings: vehicles.length,
        activeListings: vehicles.filter(({ status }) => status === "AVAILABLE").length,
        reservedListings: vehicles.filter(({ status }) => status === "RESERVED").length,
        soldListings: vehicles.filter(({ status }) => status === "SOLD").length,
        facilitatedGmv: vehicles.reduce((sum, row) => sum + (row.agreedPrice ?? 0), 0),
        totalViews,
        totalFavorites: vehicles.reduce((sum, row) => sum + row.favoriteCount, 0),
        totalReservations,
        viewToReservationRate: viewToReservationRate(totalReservations, totalViews),
        sellerMedianDaysToSell: medianDays(sellerDurations),
        platformMedianDaysToSell: medianDays(platformDurations),
      },
      priceComparison: vehicles.slice(0, 8).map((vehicle) => ({
        vehicleId: vehicle.id,
        label: `${vehicle.brand} ${vehicle.model}`,
        askingPrice: vehicle.askingPrice,
        peerMedianPrice: vehicle.peerMedianPrice,
        diffPercent: vehicle.priceDiffPercent,
        status: vehicle.status,
      })),
      funnel: computeDeduplicatedFunnel(sellerEvents, vehicleSellerMap),
      dailyActivity: Array.from(activity, ([date, { views, reservations }]) => ({
        date,
        views: views.size,
        reservations,
      })),
      vehicles,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
