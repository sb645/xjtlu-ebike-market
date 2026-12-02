import { Prisma, type VehicleStatus } from "@prisma/client";
import { computeTieredPriceReference } from "@/lib/analytics/metrics";
import { conflict, forbidden, notFound, unprocessable } from "@/lib/api/errors";
import { assertCan, type AuthActor, type PolicyAction } from "@/lib/auth/policy";
import { prisma } from "@/lib/prisma";
import { maskDisplayName } from "@/lib/utils";
import {
  canUnlockContact,
  getEffectiveReservationStatus,
  RESERVATION_ACCEPTED_TTL_HOURS,
  RESERVATION_PENDING_TTL_HOURS,
} from "@/lib/reservations/status";
import type { ConfirmReservationInput, CreateReservationInput } from "@/lib/validation/transaction";
import { publicVehicleWhere, readMarketPricePeers, readVehicleViewCounts } from "@/server/repositories/analytics.repository";
import type { VehicleCardDto } from "@/types/market";
import type {
  BuyerWorkspaceDto,
  ReservationItemDto,
  SellerVehicleItemDto,
  SellerWorkspaceDto,
} from "@/types/transaction";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function liveReservation(now: Date) {
  return { status: "ACCEPTED", expiresAt: { gt: now } } satisfies Prisma.ReservationWhereInput;
}

function liveAcceptedSelection(now: Date) {
  return { where: liveReservation(now), select: { id: true }, take: 1 };
}

function effectiveVehicleStatus(status: VehicleStatus, hasAccepted: boolean): VehicleStatus {
  return status === "RESERVED" && !hasAccepted ? "AVAILABLE" : status;
}

export async function expireStaleReservationsForVehicle(
  tx: Prisma.TransactionClient,
  vehicleId: string,
  now = new Date(),
): Promise<{ expiredPending: number; expiredAccepted: number }> {
  // Take the vehicle lock first, even when there are no stale reservations.
  // All vehicle/reservation mutations then take row locks in the same order.
  await tx.$queryRaw`SELECT id FROM "Vehicle" WHERE id = ${vehicleId} FOR UPDATE`;

  const stale = { vehicleId, expiresAt: { lte: now } };
  const { count: expiredPending } = await tx.reservation.updateMany({
    where: { ...stale, status: "PENDING" },
    data: { status: "EXPIRED" },
  });
  const { count: expiredAccepted } = await tx.reservation.updateMany({
    where: { ...stale, status: "ACCEPTED" },
    data: { status: "EXPIRED" },
  });
  if (expiredAccepted > 0) {
    await tx.vehicle.updateMany({
      where: {
        id: vehicleId,
        status: "RESERVED",
        deletedAt: null,
        reservations: { none: liveReservation(now) },
      },
      data: { status: "AVAILABLE" },
    });
  }
  return { expiredPending, expiredAccepted };
}

const counterpartySelect = {
  id: true,
  name: true,
  studentVerified: true,
  campusZone: true,
  contactWechat: true,
  contactPhone: true,
} satisfies Prisma.UserSelect;

function reservationRelations(now: Date) {
  return {
    buyer: { select: counterpartySelect },
    vehicle: {
      select: {
        id: true,
        title: true,
        brand: true,
        model: true,
        askingPrice: true,
        images: true,
        campusZone: true,
        pickupLandmark: true,
        status: true,
        reservations: liveAcceptedSelection(now),
        seller: { select: counterpartySelect },
      },
    },
  } satisfies Prisma.ReservationInclude;
}

type ReservationWithRelations = Prisma.ReservationGetPayload<{
  include: ReturnType<typeof reservationRelations>;
}>;

function toReservationItem(
  row: ReservationWithRelations,
  role: AuthActor["activeRole"],
  now: Date,
): ReservationItemDto {
  const { seller, reservations, images, status, ...vehicle } = row.vehicle;
  const { contactWechat, contactPhone, ...counterparty } = role === "SELLER" ? row.buyer : seller;
  const unlockedContact = canUnlockContact(row, now)
    ? { wechat: contactWechat, phone: contactPhone }
    : null;
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    status: getEffectiveReservationStatus(row, now),
    rawStatus: row.status,
    scheduledAt: row.scheduledAt.toISOString(),
    pickupLandmark: row.pickupLandmark,
    buyerNote: row.buyerNote,
    agreedPrice: row.agreedPrice,
    expiresAt: row.expiresAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    vehicle: {
      ...vehicle,
      status: effectiveVehicleStatus(status, reservations.length > 0),
      coverImage: images[0] ?? "",
    },
    counterparty: {
      ...counterparty,
      name: unlockedContact ? counterparty.name : maskDisplayName(counterparty.name),
      unlockedContact,
    },
  };
}

const vehicleCardFields = {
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

export function sellerVehicleSelect(now: Date) {
  return {
    ...vehicleCardFields,
    accessories: true,
    description: true,
    anomalyReason: true,
    updatedAt: true,
    reservations: liveAcceptedSelection(now),
    _count: {
      select: {
        favorites: true,
        reservations: { where: { status: "PENDING", expiresAt: { gt: now } } },
      },
    },
  } satisfies Prisma.VehicleSelect;
}

export function toSellerVehicleItem(
  row: Prisma.VehicleGetPayload<{ select: ReturnType<typeof sellerVehicleSelect> }>,
  viewCount: number,
): SellerVehicleItemDto {
  const {
    reservations, _count, status, createdAt, updatedAt, ...vehicle
  } = row;
  const hasAcceptedReservation = reservations.length > 0;
  return {
    ...vehicle,
    status: effectiveVehicleStatus(status, hasAcceptedReservation),
    coverImage: vehicle.images[0] ?? "",
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
    viewCount,
    favoriteCount: _count.favorites,
    pendingReservationCount: _count.reservations,
    hasAcceptedReservation,
  };
}

const newestFirst = [{ createdAt: "desc" }, { id: "desc" }] as const;

export async function listBuyerWorkspace(actor: AuthActor, now = new Date()): Promise<BuyerWorkspaceDto> {
  assertCan(actor, "reservation:read", { buyerId: actor.userId });
  if (actor.activeRole !== "BUYER") throw forbidden();

  return prisma.$transaction(async (tx) => {
    const reservations = await tx.reservation.findMany({
      where: { buyerId: actor.userId, vehicle: { deletedAt: null } },
      orderBy: [...newestFirst],
      include: reservationRelations(now),
    });

    const favorites = await tx.favorite.findMany({
      where: { userId: actor.userId, vehicle: publicVehicleWhere },
      orderBy: [...newestFirst],
      select: {
        vehicle: {
          select: {
            ...vehicleCardFields,
            reservations: liveAcceptedSelection(now),
            _count: { select: { favorites: true } },
            seller: { select: { name: true, studentVerified: true } },
          },
        },
      },
    });
    const [peers, views] = await Promise.all([
      readMarketPricePeers(tx, now),
      readVehicleViewCounts(tx, favorites.map(({ vehicle }) => vehicle.id)),
    ]);

    return {
      reservations: reservations.map((row) => toReservationItem(row, actor.activeRole, now)),
      favorites: favorites.map(({ vehicle }): VehicleCardDto => {
        const { seller, reservations, _count, images, status, createdAt, ...card } = vehicle;
        return {
          ...card,
          status: effectiveVehicleStatus(status, reservations.length > 0),
          coverImage: images[0] ?? "",
          imageCount: images.length,
          createdAt: createdAt.toISOString(),
          sellerName: maskDisplayName(seller.name),
          sellerVerified: seller.studentVerified,
          favoriteCount: _count.favorites,
          viewCount: views.get(card.id) ?? 0,
          isFavorited: true,
          priceReference: computeTieredPriceReference(card, peers),
        };
      }),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function listSellerWorkspace(actor: AuthActor, now = new Date()): Promise<SellerWorkspaceDto> {
  assertCan(actor, "vehicle:seller_list");
  const where = { sellerId: actor.userId, deletedAt: null };
  return prisma.$transaction(async (tx) => {
    const rows = await tx.vehicle.findMany({
      where,
      orderBy: [...newestFirst],
      select: sellerVehicleSelect(now),
    });
    const reservations = await tx.reservation.findMany({
      where: { vehicle: where },
      orderBy: [...newestFirst],
      include: reservationRelations(now),
    });
    const views = await readVehicleViewCounts(tx, rows.map(({ id }) => id));
    const vehicles = rows.map((row) => toSellerVehicleItem(row, views.get(row.id) ?? 0));

    return {
      vehicles,
      reservations: reservations.map((row) => toReservationItem(row, actor.activeRole, now)),
      summary: {
        availableCount: vehicles.filter(({ status }) => status === "AVAILABLE").length,
        reservedCount: vehicles.filter(({ status }) => status === "RESERVED").length,
        soldCount: vehicles.filter(({ status }) => status === "SOLD").length,
        pendingReviewCount: vehicles.filter(({ moderationStatus }) => moderationStatus === "PENDING_REVIEW").length,
        pendingReservationCount: vehicles.reduce((total, row) => total + row.pendingReservationCount, 0),
      },
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

async function auditReservation(
  tx: Prisma.TransactionClient,
  actor: AuthActor,
  targetId: string,
  action: string,
  metadata?: Prisma.InputJsonObject,
) {
  await tx.auditLog.create({
    data: { action, actorId: actor.userId, actorRole: actor.activeRole, targetType: "Reservation", targetId, metadata },
  });
}

async function readReservationItem(
  tx: Prisma.TransactionClient,
  id: string,
  actor: AuthActor,
  now: Date,
) {
  const row = await tx.reservation.findUniqueOrThrow({ where: { id }, include: reservationRelations(now) });
  return toReservationItem(row, actor.activeRole, now);
}

export async function createReservation(
  actor: AuthActor,
  input: CreateReservationInput,
  now = new Date(),
): Promise<ReservationItemDto> {
  const scheduledAt = new Date(input.scheduledAt);
  const offsetMs = scheduledAt.getTime() - now.getTime();
  if (!Number.isFinite(offsetMs) || offsetMs < -5 * 60_000 || offsetMs > 14 * DAY_MS) {
    throw unprocessable("预约看车时间需在当前时间至未来 14 天内");
  }

  const vehicleWhere = { id: input.vehicleId, deletedAt: null };
  const vehicle = await prisma.vehicle.findFirst({ where: vehicleWhere, select: { id: true, sellerId: true } });
  if (!vehicle) throw notFound("该车辆不存在");
  assertCan(actor, "reservation:create", { sellerId: vehicle.sellerId });

  return prisma.$transaction(async (tx) => {
    await expireStaleReservationsForVehicle(tx, vehicle.id, now);
    const current = await tx.vehicle.findFirst({
      where: vehicleWhere,
      select: { status: true, moderationStatus: true },
    });
    if (!current) throw notFound("该车辆不存在");
    if (current.moderationStatus !== "APPROVED" || current.status !== "AVAILABLE") {
      throw conflict("该车辆当前不可预约");
    }

    const existing = await tx.reservation.findFirst({
      where: {
        vehicleId: vehicle.id,
        buyerId: actor.userId,
        status: { in: ["PENDING", "ACCEPTED"] },
        expiresAt: { gt: now },
      },
      select: { id: true },
    });
    if (existing) throw conflict("你已对该车辆发起过有效预约，请勿重复提交");

    const created = await tx.reservation.create({
      data: {
        ...input,
        scheduledAt,
        buyerId: actor.userId,
        status: "PENDING",
        expiresAt: new Date(now.getTime() + RESERVATION_PENDING_TTL_HOURS * HOUR_MS),
        createdAt: now,
      },
      include: reservationRelations(now),
    });
    await tx.analyticsEvent.create({
      data: {
        eventType: "CREATE_RESERVATION", vehicleId: vehicle.id, userId: actor.userId,
        visitorKey: "user:" + actor.userId, createdAt: now,
      },
    });
    await auditReservation(tx, actor, created.id, "RESERVATION_CREATE");
    return toReservationItem(created, actor.activeRole, now);
  });
}

type ReservationAction = Extract<PolicyAction,
  "reservation:accept" | "reservation:reject" | "reservation:confirm_complete" | "reservation:cancel"
>;

async function mutateReservation(
  actor: AuthActor,
  id: string,
  now: Date,
  action: ReservationAction,
  mutate: (tx: Prisma.TransactionClient, vehicleId: string) => Promise<void>,
): Promise<ReservationItemDto> {
  const row = await prisma.reservation.findFirst({
    where: { id, vehicle: { deletedAt: null } },
    select: { vehicleId: true, buyerId: true, vehicle: { select: { sellerId: true } } },
  });
  if (!row) throw notFound("该预约不存在");
  assertCan(actor, action, { buyerId: row.buyerId, sellerId: row.vehicle.sellerId });

  try {
    return await prisma.$transaction(async (tx) => {
      await expireStaleReservationsForVehicle(tx, row.vehicleId, now);
      const vehicle = await tx.vehicle.findFirst({
        where: { id: row.vehicleId, deletedAt: null },
        select: { id: true },
      });
      if (!vehicle) throw notFound("该预约不存在");
      await mutate(tx, row.vehicleId);
      return readReservationItem(tx, id, actor, now);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")) {
      throw conflict("该车辆已被其他并发请求锁定或当前预约状态已变更，请刷新重试");
    }
    throw error;
  }
}

export function acceptReservation(actor: AuthActor, id: string, now = new Date()): Promise<ReservationItemDto> {
  return mutateReservation(actor, id, now, "reservation:accept", async (tx, vehicleId) => {
    const lockVehicle = await tx.vehicle.updateMany({
      where: { id: vehicleId, status: "AVAILABLE", deletedAt: null, moderationStatus: "APPROVED" },
      data: { status: "RESERVED" },
    });
    if (!lockVehicle.count) throw conflict("该车辆当前不可接受预约");

    const accepted = await tx.reservation.updateMany({
      where: { id, status: "PENDING", expiresAt: { gt: now } },
      data: {
        status: "ACCEPTED",
        acceptedAt: now,
        expiresAt: new Date(now.getTime() + RESERVATION_ACCEPTED_TTL_HOURS * HOUR_MS),
      },
    });
    if (!accepted.count) throw conflict("当前预约已过期或状态已变更");
    await tx.reservation.updateMany({
      where: { vehicleId, id: { not: id }, status: "PENDING" },
      data: { status: "REJECTED" },
    });
    await auditReservation(tx, actor, id, "RESERVATION_ACCEPT");
  });
}

export function rejectReservation(actor: AuthActor, id: string, now = new Date()): Promise<ReservationItemDto> {
  return mutateReservation(actor, id, now, "reservation:reject", async (tx) => {
    const rejected = await tx.reservation.updateMany({
      where: { id, status: "PENDING", expiresAt: { gt: now } },
      data: { status: "REJECTED" },
    });
    if (!rejected.count) throw conflict("当前预约已过期或状态已变更");
    await auditReservation(tx, actor, id, "RESERVATION_REJECT");
  });
}

export function confirmReservationComplete(
  actor: AuthActor,
  id: string,
  input: ConfirmReservationInput,
  now = new Date(),
): Promise<ReservationItemDto> {
  return mutateReservation(actor, id, now, "reservation:confirm_complete", async (tx, vehicleId) => {
    const completed = await tx.reservation.updateMany({
      where: { id, ...liveReservation(now) },
      data: { status: "COMPLETED", agreedPrice: input.agreedPrice, completedAt: now },
    });
    if (!completed.count) throw conflict("当前预约已过期或无法确认成交");

    const sold = await tx.vehicle.updateMany({
      where: { id: vehicleId, status: "RESERVED", deletedAt: null },
      data: { status: "SOLD" },
    });
    if (!sold.count) throw conflict("当前车辆状态无法确认成交");

    await tx.analyticsEvent.create({
      data: {
        eventType: "COMPLETE_DEAL", vehicleId, userId: actor.userId,
        visitorKey: "user:" + actor.userId, createdAt: now,
      },
    });
    await auditReservation(tx, actor, id, "RESERVATION_COMPLETE", { agreedPrice: input.agreedPrice, vehicleId });
  });
}

export function cancelReservation(actor: AuthActor, id: string, now = new Date()): Promise<ReservationItemDto> {
  return mutateReservation(actor, id, now, "reservation:cancel", async (tx, vehicleId) => {
    const row = await tx.reservation.findUniqueOrThrow({
      where: { id },
      select: { status: true, expiresAt: true },
    });
    const status = getEffectiveReservationStatus(row, now);
    if (actor.activeRole === "SELLER" && status === "PENDING") {
      throw conflict("待确认预约请使用「拒绝」操作");
    }
    const canCancel = (status === "ACCEPTED" && actor.activeRole !== "ADMIN") ||
      (status === "PENDING" && actor.activeRole === "BUYER");
    if (!canCancel) throw conflict("当前预约已过期或已结束，无法取消");

    const cancelled = await tx.reservation.updateMany({
      where: { id, status, expiresAt: { gt: now } },
      data: { status: "CANCELLED" },
    });
    if (!cancelled.count) throw conflict("当前预约已过期或已结束，无法取消");
    if (status === "ACCEPTED") {
      await tx.vehicle.updateMany({
        where: { id: vehicleId, status: "RESERVED", deletedAt: null },
        data: { status: "AVAILABLE" },
      });
    }
    await auditReservation(tx, actor, id, "RESERVATION_CANCEL");
  });
}
