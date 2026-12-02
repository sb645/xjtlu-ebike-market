import { forbidden, notFound } from "@/lib/api/errors";
import { assertCan, type AuthActor } from "@/lib/auth/policy";
import { prisma } from "@/lib/prisma";
import { publicVehicleWhere } from "@/server/repositories/analytics.repository";
import type { FavoriteToggleResultDto } from "@/types/transaction";

export async function toggleFavorite(actor: AuthActor, vehicleId: string): Promise<FavoriteToggleResultDto> {
  assertCan(actor, "favorite:toggle");
  return prisma.$transaction(async (tx) => {
    // Serialize toggles so each request observes the preceding committed state.
    await tx.$queryRaw`SELECT id FROM "Vehicle" WHERE id = ${vehicleId} FOR UPDATE`;
    const vehicle = await tx.vehicle.findFirst({
      where: { id: vehicleId, ...publicVehicleWhere },
      select: { sellerId: true },
    });
    if (!vehicle) throw notFound("该车辆不存在");
    if (vehicle.sellerId === actor.userId) throw forbidden("不能收藏自己发布的车辆");

    const key = { userId: actor.userId, vehicleId };
    const where = { userId_vehicleId: key };
    const existing = await tx.favorite.findUnique({ where, select: { id: true } });
    if (existing) {
      await tx.favorite.delete({ where });
    } else {
      await tx.favorite.create({ data: key });
    }
    await tx.analyticsEvent.create({
      data: { ...key, eventType: existing ? "UNFAVORITE" : "FAVORITE", visitorKey: "user:" + actor.userId },
    });
    const favoriteCount = await tx.favorite.count({ where: { vehicleId } });
    return { vehicleId, isFavorited: !existing, favoriteCount };
  });
}
