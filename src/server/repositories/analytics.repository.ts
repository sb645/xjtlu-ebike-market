import { Prisma } from "@prisma/client";
import { CAMPUS_ZONE_LABELS } from "@/lib/constants/xjtlu";
import type { AnalyticsEventType, CampusZone } from "@prisma/client";
import type { CampusSupplyDemandItemDto } from "@/types/analytics";

type Database = Prisma.TransactionClient;

export const publicVehicleWhere = {
  deletedAt: null,
  moderationStatus: "APPROVED",
} satisfies Prisma.VehicleWhereInput;

// The initial migration stores UTC wall-clock values in TIMESTAMP(3) columns.
function utcTimestamp(date: Date) {
  return Prisma.sql`${date.toISOString()}::timestamp`;
}

export function readMarketPricePeers(db: Database, now: Date) {
  return db.$queryRaw<Array<{ id: string; brand: string; ageMonths: number; price: number }>>`
    SELECT v.id, v.brand, v."ageMonths",
      CASE WHEN v.status = 'SOLD' THEN deal."agreedPrice" ELSE v."askingPrice" END AS price
    FROM "Vehicle" v
    LEFT JOIN LATERAL (
      SELECT r."agreedPrice"
      FROM "Reservation" r
      WHERE v.status = 'SOLD'
        AND r."vehicleId" = v.id
        AND r.status = 'COMPLETED'
        AND r."completedAt" <= ${utcTimestamp(now)}
        AND r."agreedPrice" > 0
      ORDER BY r."completedAt" DESC, r.id DESC
      LIMIT 1
    ) deal ON TRUE
    WHERE v."deletedAt" IS NULL AND v."moderationStatus" = 'APPROVED'
      AND v."createdAt" <= ${utcTimestamp(now)}
      AND (v.status = 'AVAILABLE' OR (v.status = 'SOLD' AND deal."agreedPrice" IS NOT NULL))
      AND (v.status = 'SOLD' OR v."askingPrice" > 0)
  `;
}

export async function readVehicleViewCounts(db: Database, vehicleIds: string[]) {
  if (vehicleIds.length === 0) return new Map<string, number>();
  const rows = await db.$queryRaw<Array<{ vehicleId: string; views: bigint }>>`
    SELECT e."vehicleId", COUNT(DISTINCT e."visitorKey") AS views
    FROM "AnalyticsEvent" e
    JOIN "Vehicle" v ON v.id = e."vehicleId" AND v."deletedAt" IS NULL
    WHERE e."eventType" = 'VIEW_LISTING' AND e."vehicleId" IN (${Prisma.join(vehicleIds)})
      AND e."userId" IS DISTINCT FROM v."sellerId"
    GROUP BY e."vehicleId"
  `;
  return new Map(rows.map(({ vehicleId, views }) => [vehicleId, Number(views)]));
}

export async function readDailyActivity(db: Database, start: Date, end: Date) {
  const rows = await db.$queryRaw<Array<{
    date: string;
    listings: bigint;
    completedDeals: bigint;
    facilitatedGmv: bigint;
  }>>`
    WITH activity AS (
      SELECT v."createdAt" AS occurred_at, 1 AS listings, 0 AS deals, 0 AS gmv
      FROM "Vehicle" v
      WHERE v."deletedAt" IS NULL AND v."createdAt" BETWEEN ${utcTimestamp(start)} AND ${utcTimestamp(end)}
      UNION ALL
      SELECT r."completedAt", 0, 1, COALESCE(r."agreedPrice", 0)
      FROM "Reservation" r
      JOIN "Vehicle" v ON v.id = r."vehicleId" AND v."deletedAt" IS NULL
      WHERE r.status = 'COMPLETED'
        AND r."completedAt" BETWEEN ${utcTimestamp(start)} AND ${utcTimestamp(end)}
    )
    SELECT to_char((occurred_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD') AS date,
      SUM(listings) AS listings, SUM(deals) AS "completedDeals", SUM(gmv) AS "facilitatedGmv"
    FROM activity
    GROUP BY 1
  `;
  return new Map(rows.map(({ date, listings, completedDeals, facilitatedGmv }) => [
    date,
    {
      listings: Number(listings),
      completedDeals: Number(completedDeals),
      facilitatedGmv: Number(facilitatedGmv),
    },
  ]));
}

export function readCompletedDeals(db: Database, end: Date, start?: Date) {
  return db.reservation.findMany({
    where: {
      status: "COMPLETED",
      completedAt: { lte: end, ...(start && { gte: start }) },
      vehicle: start ? { deletedAt: null } : publicVehicleWhere,
    },
    select: {
      agreedPrice: true,
      completedAt: true,
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          ageMonths: true,
          originalPrice: true,
          askingPrice: true,
          licenseType: true,
          batteryType: true,
          createdAt: true,
        },
      },
    },
    orderBy: [{ completedAt: "asc" }, { id: "asc" }],
  });
}

export async function readCampusSupplyDemand(
  db: Database,
  end: Date,
  start?: Date,
): Promise<CampusSupplyDemandItemDto[]> {
  const rows = await db.$queryRaw<Array<{
    campusZone: CampusZone;
    activeSupply: bigint;
    reservationDemand: bigint;
    favoriteDemand: bigint;
    completedDeals: bigint;
  }>>`
    WITH market AS (
      SELECT id, "sellerId", "campusZone", status
      FROM "Vehicle"
      WHERE "deletedAt" IS NULL AND "moderationStatus" = 'APPROVED'
        AND "createdAt" <= ${utcTimestamp(end)}
    ), supply AS (
      SELECT "campusZone", COUNT(*) AS count
      FROM market WHERE status = 'AVAILABLE' GROUP BY "campusZone"
    ), reservations AS (
      SELECT m."campusZone",
        COUNT(*) FILTER (WHERE r."createdAt" <= ${utcTimestamp(end)}
          ${start ? Prisma.sql`AND r."createdAt" >= ${utcTimestamp(start)}` : Prisma.empty}) AS demand,
        COUNT(*) FILTER (WHERE r.status = 'COMPLETED' AND r."completedAt" <= ${utcTimestamp(end)}
          ${start ? Prisma.sql`AND r."completedAt" >= ${utcTimestamp(start)}` : Prisma.empty}) AS deals
      FROM "Reservation" r
      JOIN market m ON m.id = r."vehicleId" AND r."buyerId" <> m."sellerId"
      GROUP BY m."campusZone"
    ), favorites AS (
      SELECT m."campusZone", COUNT(*) AS count
      FROM "Favorite" f
      JOIN market m ON m.id = f."vehicleId" AND f."userId" <> m."sellerId"
      WHERE f."createdAt" <= ${utcTimestamp(end)}
        ${start ? Prisma.sql`AND f."createdAt" >= ${utcTimestamp(start)}` : Prisma.empty}
      GROUP BY m."campusZone"
    )
    SELECT z.zone::text AS "campusZone",
      COALESCE(s.count, 0) AS "activeSupply",
      COALESCE(r.demand, 0) AS "reservationDemand",
      COALESCE(f.count, 0) AS "favoriteDemand",
      COALESCE(r.deals, 0) AS "completedDeals"
    FROM unnest(enum_range(NULL::"CampusZone")) AS z(zone)
    LEFT JOIN supply s ON s."campusZone" = z.zone
    LEFT JOIN reservations r ON r."campusZone" = z.zone
    LEFT JOIN favorites f ON f."campusZone" = z.zone
    ORDER BY z.zone
  `;
  return rows.map((row) => {
    const reservationDemand = Number(row.reservationDemand);
    const favoriteDemand = Number(row.favoriteDemand);
    return {
      campusZone: row.campusZone,
      label: CAMPUS_ZONE_LABELS[row.campusZone],
      activeSupply: Number(row.activeSupply),
      reservationDemand,
      favoriteDemand,
      totalDemand: reservationDemand + favoriteDemand,
      completedDeals: Number(row.completedDeals),
    };
  });
}

export async function readSellThroughCohort(db: Database, start: Date, end: Date) {
  const [row] = await db.$queryRaw<Array<{ cohortSize: bigint; soldWithin30d: bigint }>>`
    SELECT COUNT(*) AS "cohortSize", COUNT(*) FILTER (WHERE EXISTS (
      SELECT 1 FROM "Reservation" r
      WHERE r."vehicleId" = v.id AND r.status = 'COMPLETED'
        AND r."completedAt" >= v."createdAt"
        AND r."completedAt" <= v."createdAt" + INTERVAL '30 days'
    )) AS "soldWithin30d"
    FROM "Vehicle" v
    WHERE v."deletedAt" IS NULL AND v."moderationStatus" = 'APPROVED'
      AND v."createdAt" BETWEEN ${utcTimestamp(start)} AND ${utcTimestamp(end)}
  `;
  return { cohortSize: Number(row.cohortSize), soldWithin30d: Number(row.soldWithin30d) };
}

export async function readActiveUserCounts(db: Database, start: Date, end: Date) {
  const [row] = await db.$queryRaw<Array<{
    totalBuyers: bigint;
    totalSellers: bigint;
    newUsersInRange: bigint;
  }>>`
    SELECT COUNT(*) FILTER (WHERE "status" = 'ACTIVE' AND "canBuy" AND NOT "isAdmin") AS "totalBuyers",
      COUNT(*) FILTER (WHERE "status" = 'ACTIVE' AND "isSeller" AND NOT "isAdmin") AS "totalSellers",
      COUNT(*) FILTER (WHERE "createdAt" >= ${utcTimestamp(start)}) AS "newUsersInRange"
    FROM "User"
    WHERE "createdAt" <= ${utcTimestamp(end)}
  `;
  return {
    totalBuyers: Number(row.totalBuyers),
    totalSellers: Number(row.totalSellers),
    newUsersInRange: Number(row.newUsersInRange),
  };
}

export async function readFunnelEvents(db: Database, start: Date, end: Date) {
  const rows = await db.$queryRaw<Array<{
    eventType: AnalyticsEventType;
    vehicleId: string;
    visitorKey: string;
    userId: string | null;
    sellerId: string;
  }>>`
    SELECT DISTINCT e."eventType", e."vehicleId", e."visitorKey", e."userId", v."sellerId"
    FROM "AnalyticsEvent" e
    JOIN "Vehicle" v ON v.id = e."vehicleId" AND v."deletedAt" IS NULL
    WHERE e."eventType" IN ('VIEW_LISTING', 'FAVORITE', 'CREATE_RESERVATION', 'COMPLETE_DEAL')
      AND e."createdAt" BETWEEN ${utcTimestamp(start)} AND ${utcTimestamp(end)}
  `;
  return {
    events: rows,
    vehicleSellerMap: new Map(rows.map(({ vehicleId, sellerId }) => [vehicleId, sellerId])),
  };
}

export async function readPendingAnomalies(db: Database, now: Date) {
  const rows = await db.vehicle.findMany({
    where: { deletedAt: null, moderationStatus: "PENDING_REVIEW", createdAt: { lte: now } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      brand: true,
      model: true,
      askingPrice: true,
      originalPrice: true,
      campusZone: true,
      anomalyReason: true,
      createdAt: true,
      seller: { select: { name: true } },
    },
  });
  return rows.map(({ seller, createdAt, ...vehicle }) => ({
    ...vehicle,
    sellerName: seller.name,
    createdAt: createdAt.toISOString(),
  }));
}
