import { Prisma } from "@prisma/client";
import { computeMedian, computeTieredPriceReference } from "@/lib/analytics/metrics";
import { conflict, forbidden, notFound, unprocessable } from "@/lib/api/errors";
import { assertCan, type AuthActor } from "@/lib/auth/policy";
import { PRICING_ANOMALY_HIGH_RATIO, PRICING_ANOMALY_LOW_RATIO } from "@/lib/constants/xjtlu";
import { prisma } from "@/lib/prisma";
import { SEED_IMAGE_PATHS } from "@/lib/seed/catalog";
import type { PricingSuggestionQueryInput, VehicleCreateInput, VehicleUpdateInput } from "@/lib/validation/transaction";
import { readCompletedDeals, readMarketPricePeers, readVehicleViewCounts } from "@/server/repositories/analytics.repository";
import { expireStaleReservationsForVehicle, sellerVehicleSelect, toSellerVehicleItem } from "@/server/services/reservation.service";
import type { PriceReferenceDto } from "@/types/market";
import type { PricingSuggestionDto, SellerVehicleItemDto } from "@/types/transaction";

const imagePrefix = "/api/v1/images/";
const lockedVehicleMessage = "当前车辆已有生效预订或已成交，暂不支持修改或下架";

function detectPricingAnomaly(
  { medianPrice, sampleSize }: PriceReferenceDto,
  askingPrice?: number,
): PricingSuggestionDto["anomalyWarning"] {
  if (askingPrice !== undefined && medianPrice !== null && medianPrice > 0 && sampleSize >= 3) {
    const ratio = askingPrice / medianPrice;
    if (ratio < PRICING_ANOMALY_LOW_RATIO) {
      return {
        isAnomaly: true,
        direction: "LOW",
        reason: `挂牌价明显低于同类参考中位价 ¥${medianPrice} 的 45%，可能存在低价引流或信息误填，需管理员核查`,
      };
    }
    if (ratio > PRICING_ANOMALY_HIGH_RATIO) {
      return {
        isAnomaly: true,
        direction: "HIGH",
        reason: `挂牌价高于同类参考中位价 ¥${medianPrice} 的 180%，显著偏离校园行情，需管理员核查`,
      };
    }
  }
  return { isAnomaly: false, direction: null, reason: null };
}

function summarizeSoldDays(
  deals: Awaited<ReturnType<typeof readCompletedDeals>>,
  { brand, ageMonths, excludeVehicleId }: PricingSuggestionQueryInput,
) {
  const eligible = deals.filter(({ vehicle }) => vehicle.id !== excludeVehicleId);
  const byBrand = eligible.filter(({ vehicle }) => vehicle.brand === brand);
  const byAge = byBrand.filter(({ vehicle }) => Math.abs(vehicle.ageMonths - ageMonths) <= 6);
  const matched = [byAge, byBrand].find((group) => group.length >= 3) ?? eligible;
  const median = computeMedian(matched.map(({ completedAt, vehicle }) =>
    Math.max(0.5, (completedAt!.getTime() - vehicle.createdAt.getTime()) / 86_400_000),
  ));
  return {
    medianSoldDays: median === null ? null : Math.round(median * 10) / 10,
    soldSampleSize: matched.length,
  };
}

export async function getPricingSuggestion(
  actor: AuthActor,
  input: PricingSuggestionQueryInput,
  now = new Date(),
): Promise<PricingSuggestionDto> {
  assertCan(actor, "vehicle:create");
  const [peers, deals] = await Promise.all([readMarketPricePeers(prisma, now), readCompletedDeals(prisma, now)]);
  const reference = computeTieredPriceReference({
    id: input.excludeVehicleId ?? "",
    brand: input.brand,
    ageMonths: input.ageMonths,
    askingPrice: input.askingPrice ?? 0,
  }, peers);
  if (input.askingPrice === undefined) {
    reference.diffPercent = null;
    reference.label = "INSUFFICIENT";
  }
  return {
    reference,
    suggestedMinPrice: reference.q1Price ? Math.round(reference.q1Price) : null,
    suggestedMaxPrice: reference.q3Price ? Math.round(reference.q3Price) : null,
    ...summarizeSoldDays(deals, input),
    anomalyWarning: detectPricingAnomaly(reference, input.askingPrice),
  };
}

async function validateImages(
  tx: Prisma.TransactionClient,
  userId: string,
  images: string[],
  retainedImages: string[] = [],
) {
  const unique = [...new Set(images)];
  const uploadIds: string[] = [];
  for (const url of unique) {
    if (retainedImages.includes(url) || SEED_IMAGE_PATHS.includes(url)) continue;
    if (!url.startsWith(imagePrefix) || !/^[a-zA-Z0-9_-]+$/.test(url.slice(imagePrefix.length))) {
      throw unprocessable("图片地址不合法");
    }
    uploadIds.push(url.slice(imagePrefix.length));
  }
  if (uploadIds.length) {
    const ownedCount = await tx.uploadedImage.count({ where: { id: { in: uploadIds }, uploaderId: userId } });
    if (ownedCount !== uploadIds.length) throw forbidden("仅可使用自己上传的图片");
  }
  return unique;
}

async function findVehicleForMutation(actor: AuthActor, id: string, action: "vehicle:update" | "vehicle:delete") {
  const row = await prisma.vehicle.findFirst({ where: { id, deletedAt: null }, select: { sellerId: true } });
  if (!row) throw notFound("该车辆不存在");
  assertCan(actor, action, { sellerId: row.sellerId });
}

async function readEditableVehicle(tx: Prisma.TransactionClient, id: string, now: Date) {
  await expireStaleReservationsForVehicle(tx, id, now);
  const vehicle = await tx.vehicle.findFirst({
    where: { id, deletedAt: null },
    include: { reservations: { where: { status: "ACCEPTED", expiresAt: { gt: now } }, select: { id: true }, take: 1 } },
  });
  if (!vehicle) throw notFound("该车辆不存在");
  if (vehicle.status === "RESERVED" || vehicle.status === "SOLD" || vehicle.reservations.length) {
    throw conflict(lockedVehicleMessage);
  }
  return vehicle;
}

async function rejectPendingReservations(tx: Prisma.TransactionClient, vehicleId: string) {
  await tx.reservation.updateMany({ where: { vehicleId, status: "PENDING" }, data: { status: "REJECTED" } });
}

async function auditVehicle(
  tx: Prisma.TransactionClient,
  actor: AuthActor,
  targetId: string,
  action: string,
  metadata?: Prisma.InputJsonObject,
) {
  await tx.auditLog.create({
    data: { action, actorId: actor.userId, actorRole: actor.activeRole, targetType: "Vehicle", targetId, metadata },
  });
}

export async function getSellerVehicleForEdit(
  actor: AuthActor,
  vehicleId: string,
  now = new Date(),
): Promise<SellerVehicleItemDto | null> {
  assertCan(actor, "vehicle:seller_list");
  return prisma.$transaction(async (tx) => {
    const row = await tx.vehicle.findFirst({
      where: { id: vehicleId, deletedAt: null },
      select: { ...sellerVehicleSelect(now), sellerId: true },
    });
    if (!row) return null;
    const { sellerId, ...vehicle } = row;
    if (sellerId !== actor.userId) throw forbidden("仅可查看自己发布的车辆");
    const views = await readVehicleViewCounts(tx, [vehicleId]);
    return toSellerVehicleItem(vehicle, views.get(vehicleId) ?? 0);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function createVehicle(
  actor: AuthActor,
  input: VehicleCreateInput,
  now = new Date(),
): Promise<SellerVehicleItemDto> {
  assertCan(actor, "vehicle:create");
  return prisma.$transaction(async (tx) => {
    const images = await validateImages(tx, actor.userId, input.images);
    const reference = computeTieredPriceReference({ ...input, id: "" }, await readMarketPricePeers(tx, now));
    const warning = detectPricingAnomaly(reference, input.askingPrice);
    const moderationStatus = warning.isAnomaly ? "PENDING_REVIEW" : "APPROVED";

    const created = await tx.vehicle.create({
      data: { ...input, images, sellerId: actor.userId, moderationStatus, anomalyReason: warning.reason, createdAt: now },
      select: sellerVehicleSelect(now),
    });
    await auditVehicle(tx, actor, created.id, "VEHICLE_CREATE", {
      moderationStatus, brand: created.brand, askingPrice: created.askingPrice,
    });
    return toSellerVehicleItem(created, 0);
  });
}

export async function updateVehicle(
  actor: AuthActor,
  vehicleId: string,
  input: VehicleUpdateInput,
  now = new Date(),
): Promise<SellerVehicleItemDto> {
  await findVehicleForMutation(actor, vehicleId, "vehicle:update");
  return prisma.$transaction(async (tx) => {
    const existing = await readEditableVehicle(tx, vehicleId, now);
    const images = input.images === undefined
      ? undefined
      : await validateImages(tx, actor.userId, input.images, existing.images);
    let { moderationStatus, anomalyReason } = existing;
    const pricingChanged =
      input.askingPrice !== undefined || input.brand !== undefined || input.ageMonths !== undefined;
    if (pricingChanged || moderationStatus === "REJECTED") {
      const target = {
        id: vehicleId,
        brand: input.brand ?? existing.brand,
        ageMonths: input.ageMonths ?? existing.ageMonths,
        askingPrice: input.askingPrice ?? existing.askingPrice,
      };
      const reference = computeTieredPriceReference(target, await readMarketPricePeers(tx, now));
      const warning = detectPricingAnomaly(reference, target.askingPrice);
      if (moderationStatus === "PENDING_REVIEW") {
        anomalyReason = warning.isAnomaly ? warning.reason : anomalyReason;
      } else {
        moderationStatus = moderationStatus === "REJECTED" || warning.isAnomaly ? "PENDING_REVIEW" : "APPROVED";
        anomalyReason = warning.reason;
      }
    }

    if (input.status === "OFF_SHELF") await rejectPendingReservations(tx, vehicleId);
    const updated = await tx.vehicle.update({
      where: { id: vehicleId },
      data: { ...input, images, moderationStatus, anomalyReason },
      select: sellerVehicleSelect(now),
    });
    await auditVehicle(tx, actor, vehicleId, "VEHICLE_UPDATE");
    const views = await readVehicleViewCounts(tx, [vehicleId]);
    return toSellerVehicleItem(updated, views.get(vehicleId) ?? 0);
  });
}

export async function deleteVehicle(
  actor: AuthActor,
  vehicleId: string,
  now = new Date(),
): Promise<{ id: string; deleted: true }> {
  await findVehicleForMutation(actor, vehicleId, "vehicle:delete");
  return prisma.$transaction(async (tx) => {
    await readEditableVehicle(tx, vehicleId, now);
    await tx.vehicle.update({ where: { id: vehicleId }, data: { deletedAt: now, status: "OFF_SHELF" } });
    await rejectPendingReservations(tx, vehicleId);
    await auditVehicle(tx, actor, vehicleId, "VEHICLE_DELETE");
    return { id: vehicleId, deleted: true };
  });
}
