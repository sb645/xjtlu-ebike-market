import { BatteryType, CampusZone, LicenseType, Prisma } from "@prisma/client";
import { computeTieredPriceReference } from "@/lib/analytics/metrics";
import { can } from "@/lib/auth/policy";
import type { SessionContext } from "@/lib/auth/session";
import {
  CAMPUS_KEYS,
  CAMPUS_ZONES_BY_CAMPUS,
} from "@/lib/constants/xjtlu";
import { prisma } from "@/lib/prisma";
import { canUnlockContact, getEffectiveReservationStatus } from "@/lib/reservations/status";
import { maskDisplayName } from "@/lib/utils";
import { publicVehicleWhere, readMarketPricePeers, readVehicleViewCounts } from "@/server/repositories/analytics.repository";
import type {
  MarketFilterInput,
  MarketListResult,
  MarketSortOption,
  VehicleDetailDto,
} from "@/types/market";

export { getPublicMarketInsights } from "@/server/services/analytics.service";

const PAGE_SIZE = 12;
const ORDER_BY: Record<MarketSortOption, Prisma.VehicleOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  price_asc: [{ askingPrice: "asc" }, { createdAt: "desc" }, { id: "desc" }],
  price_desc: [{ askingPrice: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  range_desc: [{ rangeKm: "desc" }, { createdAt: "desc" }, { id: "desc" }],
};

function parseEnum<T extends string>(values: readonly T[], candidate: string | undefined) {
  return values.find((value) => value === candidate);
}

function parseInteger(value: string | undefined, max: number) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  return number <= max ? number : undefined;
}

export function parseMarketSearchParams(
  raw: Record<string, string | string[] | undefined>,
): MarketFilterInput {
  const get = (key: string) => {
    const value = raw[key];
    const trimmed = (Array.isArray(value) ? value[0] : value)?.trim();
    return trimmed && !trimmed.includes("\0") ? trimmed : undefined;
  };
  const minPrice = parseInteger(get("minPrice"), 2_147_483_647);
  const maxPrice = parseInteger(get("maxPrice"), 2_147_483_647);
  const validRange = minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice;
  const includeReserved = get("includeReserved");

  const campusZone = parseEnum(Object.values(CampusZone), get("campusZone"));
  const campus = campusZone ? undefined : parseEnum(CAMPUS_KEYS, get("campus"));

  return {
    q: get("q")?.slice(0, 120),
    brand: get("brand")?.slice(0, 64),
    campus,
    campusZone,
    licenseType: parseEnum(Object.values(LicenseType), get("licenseType")),
    batteryType: parseEnum(Object.values(BatteryType), get("batteryType")),
    minPrice: validRange ? minPrice : undefined,
    maxPrice: validRange ? maxPrice : undefined,
    includeReserved: includeReserved === "true" || includeReserved === "1",
    sort: parseEnum(Object.keys(ORDER_BY) as MarketSortOption[], get("sort")) ?? "newest",
    page: Math.max(1, parseInteger(get("page"), Number.MAX_SAFE_INTEGER) ?? 1),
    pageSize: PAGE_SIZE,
  };
}

const vehicleFields = {
  id: true,
  title: true,
  brand: true,
  model: true,
  originalPrice: true,
  askingPrice: true,
  purchaseYear: true,
  ageMonths: true,
  batteryType: true,
  batteryHealth: true,
  rangeKm: true,
  licenseType: true,
  campusZone: true,
  pickupLandmark: true,
  images: true,
  status: true,
  moderationStatus: true,
  createdAt: true,
} satisfies Prisma.VehicleSelect;

function favoriteFields(userId: string | undefined) {
  return {
    _count: { select: { favorites: true } },
    ...(userId && {
      favorites: { where: { userId }, select: { id: true }, take: 1 },
    }),
  } satisfies Prisma.VehicleSelect;
}

export async function listMarketVehicles(
  filters: MarketFilterInput,
  viewerSession: SessionContext | null,
): Promise<MarketListResult> {
  const { q, brand, campus, campusZone, licenseType, batteryType, minPrice, maxPrice } = filters;
  const sort = filters.sort ?? "newest";
  const includeReserved = filters.includeReserved ?? false;
  const requestedPage = Number.isSafeInteger(filters.page) ? Math.max(1, filters.page!) : 1;
  const search = q?.replace(/[\\%_]/g, "\\$&");
  const now = new Date();
  const liveAccepted: Prisma.ReservationWhereInput = { status: "ACCEPTED", expiresAt: { gt: now } };
  const visible: Prisma.VehicleWhereInput = {
    ...publicVehicleWhere,
    ...(includeReserved
      ? { status: { in: ["AVAILABLE", "RESERVED"] } }
      : {
          OR: [
            { status: "AVAILABLE" },
            { status: "RESERVED", reservations: { none: liveAccepted } },
          ],
        }),
  };
  const where: Prisma.VehicleWhereInput = {
    ...visible,
    brand,
    ...(campusZone
      ? { campusZone }
      : campus
        ? { campusZone: { in: [...CAMPUS_ZONES_BY_CAMPUS[campus]] } }
        : {}),
    licenseType,
    batteryType,
    ...(minPrice !== undefined || maxPrice !== undefined
      ? { askingPrice: { gte: minPrice, lte: maxPrice } }
      : {}),
    ...(search && {
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { brand: { contains: search, mode: "insensitive" } },
        { model: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  return prisma.$transaction(async (db) => {
    const [total, brands, peers] = await Promise.all([
      db.vehicle.count({ where }),
      db.vehicle.groupBy({ by: ["brand"], where: visible, orderBy: { brand: "asc" } }),
      readMarketPricePeers(db, now),
    ]);
    const totalPages = Math.ceil(total / PAGE_SIZE);
    const page = Math.min(requestedPage, Math.max(1, totalPages));
    const vehicles = await db.vehicle.findMany({
      where,
      orderBy: ORDER_BY[sort],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...vehicleFields,
        ...favoriteFields(viewerSession?.user.id),
        reservations: { where: liveAccepted, select: { id: true }, take: 1 },
        seller: { select: { name: true, studentVerified: true } },
      },
    });
    const viewCounts = await readVehicleViewCounts(db, vehicles.map(({ id }) => id));

    return {
      items: vehicles.map(({ seller, favorites, reservations, _count, images, createdAt, status, ...vehicle }) => ({
        ...vehicle,
        status: status === "RESERVED" && reservations.length === 0 ? "AVAILABLE" : status,
        coverImage: images[0] ?? "",
        imageCount: images.length,
        createdAt: createdAt.toISOString(),
        sellerName: maskDisplayName(seller.name),
        sellerVerified: seller.studentVerified,
        favoriteCount: _count.favorites,
        viewCount: viewCounts.get(vehicle.id) ?? 0,
        isFavorited: Boolean(favorites?.length),
        priceReference: computeTieredPriceReference(vehicle, peers),
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages,
      appliedFilters: {
        q, brand, campus: campusZone ? undefined : campus, campusZone, licenseType, batteryType, minPrice, maxPrice,
        includeReserved, sort, page, pageSize: PAGE_SIZE,
      },
      availableBrands: brands.map(({ brand }) => brand),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function getVehicleDetail(
  vehicleId: string,
  viewerSession: SessionContext | null,
  now = new Date(),
): Promise<VehicleDetailDto | null> {
  const viewerId = viewerSession?.user.id;
  const canModerate = can(viewerSession?.actor, "admin:moderate_vehicle");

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
      select: {
        ...vehicleFields,
        ...favoriteFields(viewerId),
        accessories: true,
        description: true,
        anomalyReason: true,
        seller: {
          select: {
            id: true,
            name: true,
            studentVerified: true,
            campusZone: true,
            contactWechat: true,
            contactPhone: true,
          },
        },
        ...(viewerId && {
          reservations: {
            where: { buyerId: viewerId, status: { in: ["PENDING", "ACCEPTED"] } },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 1,
            select: {
              id: true,
              status: true,
              scheduledAt: true,
              pickupLandmark: true,
              buyerNote: true,
              expiresAt: true,
              agreedPrice: true,
            },
          },
        }),
      },
    });
    if (!vehicle) return null;

    const isOwner = viewerId === vehicle.seller.id;
    const [peers, viewCounts, sellerCounts, liveAccepted] = await Promise.all([
      readMarketPricePeers(db, now),
      readVehicleViewCounts(db, [vehicleId]),
      db.vehicle.groupBy({
        by: ["status"],
        where: { ...publicVehicleWhere, sellerId: vehicle.seller.id },
        _count: { _all: true },
      }),
      vehicle.status === "RESERVED"
        ? db.reservation.findFirst({
          where: { vehicleId, status: "ACCEPTED", expiresAt: { gt: now } },
          select: { id: true },
        })
        : null,
    ]);

    const {
      seller: { contactWechat, contactPhone, ...seller },
      favorites, _count, reservations, createdAt, ...details
    } = vehicle;
    const activeReservation = reservations?.[0];
    const status = activeReservation ? getEffectiveReservationStatus(activeReservation, now) : undefined;
    const unlockedContact = viewerSession && (isOwner || (activeReservation && canUnlockContact(activeReservation, now)))
      ? { wechat: contactWechat, phone: contactPhone }
      : null;
    const canRevealSellerName = isOwner || canModerate || unlockedContact !== null;

    return {
      ...details,
      status: details.status === "RESERVED" && !liveAccepted ? "AVAILABLE" : details.status,
      createdAt: createdAt.toISOString(),
      anomalyReason: isOwner || canModerate ? details.anomalyReason : null,
      favoriteCount: _count.favorites,
      viewCount: viewCounts.get(vehicleId) ?? 0,
      seller: {
        ...seller,
        name: canRevealSellerName ? seller.name : maskDisplayName(seller.name),
        listedCount: sellerCounts.reduce((sum, row) => sum + row._count._all, 0),
        soldCount: sellerCounts.find((row) => row.status === "SOLD")?._count._all ?? 0,
      },
      priceReference: computeTieredPriceReference(vehicle, peers),
      viewer: {
        authenticated: Boolean(viewerSession),
        activeRole: viewerSession?.activeRole ?? null,
        isOwner,
        isFavorited: Boolean(favorites?.length),
        canSwitchToBuyer: !isOwner && viewerSession?.activeRole !== "BUYER"
          && can(viewerSession?.actor, "role:switch", { targetRole: "BUYER" }),
        reservation: activeReservation && status ? {
          ...activeReservation,
          status,
          scheduledAt: activeReservation.scheduledAt.toISOString(),
          expiresAt: activeReservation.expiresAt.toISOString(),
        } : null,
        unlockedContact,
      },
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}
