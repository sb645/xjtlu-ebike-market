import { Prisma } from "@prisma/client";
import { conflict, forbidden, notFound } from "@/lib/api/errors";
import { assertCan, type AuthActor } from "@/lib/auth/policy";
import { toCsvWithBom } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { getEffectiveReservationStatus } from "@/lib/reservations/status";
import { formatDateKeyShanghai, formatDateTimeShanghai } from "@/lib/utils";
import type {
  AdminAuditQueryInput,
  AdminExportInput,
  AdminManageUserInput,
  AdminModerateVehicleInput,
  AdminUsersQueryInput,
  AdminVehiclesQueryInput,
} from "@/lib/validation/admin";
import { expireStaleReservationsForVehicle } from "@/server/services/reservation.service";
import type {
  AdminAuditLogRowDto,
  AdminPaginatedResult,
  AdminUserRowDto,
  AdminVehicleRowDto,
} from "@/types/admin";

const newestFirst = [{ createdAt: "desc" }, { id: "desc" }] as const;
const snapshot = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };
const personSelect = { name: true, email: true } satisfies Prisma.UserSelect;

const vehicleSelect = {
  id: true,
  title: true,
  brand: true,
  model: true,
  askingPrice: true,
  originalPrice: true,
  campusZone: true,
  status: true,
  moderationStatus: true,
  anomalyReason: true,
  sellerId: true,
  createdAt: true,
  seller: { select: personSelect },
} satisfies Prisma.VehicleSelect;

const userSelect = {
  id: true,
  name: true,
  email: true,
  studentVerified: true,
  canBuy: true,
  isSeller: true,
  isAdmin: true,
  campusZone: true,
  status: true,
  createdAt: true,
  _count: { select: { vehicles: { where: { deletedAt: null } }, reservations: true } },
} satisfies Prisma.UserSelect;

function toVehicleRow(
  { seller, createdAt, ...row }: Prisma.VehicleGetPayload<{ select: typeof vehicleSelect }>,
): AdminVehicleRowDto {
  return { ...row, sellerName: seller.name, sellerEmail: seller.email, createdAt: createdAt.toISOString() };
}

function toUserRow(
  { _count, createdAt, ...row }: Prisma.UserGetPayload<{ select: typeof userSelect }>,
): AdminUserRowDto {
  return {
    ...row,
    vehicleCount: _count.vehicles,
    reservationCount: _count.reservations,
    createdAt: createdAt.toISOString(),
  };
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

function containsLiteral(q: string) {
  return { contains: escapeLike(q), mode: "insensitive" } as const;
}

function paginated<T>(items: T[], total: number, page: number, pageSize: number): AdminPaginatedResult<T> {
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

function writeAuditLog(
  db: Prisma.TransactionClient,
  actor: AuthActor,
  action: string,
  targetType: "Vehicle" | "User" | "Export",
  targetId: string,
  metadata?: Prisma.InputJsonObject,
) {
  return db.auditLog.create({
    data: { actorId: actor.userId, actorRole: actor.activeRole, action, targetType, targetId, metadata },
  });
}

export async function listAdminVehicles(
  actor: AuthActor | null | undefined,
  { q, moderationStatus, status, page, pageSize }: AdminVehiclesQueryInput,
): Promise<AdminPaginatedResult<AdminVehicleRowDto>> {
  assertCan(actor, "admin:moderate_vehicle");
  const search = q ? containsLiteral(q) : undefined;
  const where: Prisma.VehicleWhereInput = {
    deletedAt: null,
    ...(moderationStatus !== "ALL" && { moderationStatus }),
    ...(status !== "ALL" && { status }),
    ...(search && { OR: [
      { title: search }, { brand: search }, { model: search },
      { seller: { OR: [{ name: search }, { email: search }] } },
    ] }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.vehicle.findMany({
      where, select: vehicleSelect, orderBy: [...newestFirst], skip: (page - 1) * pageSize, take: pageSize,
    }),
    prisma.vehicle.count({ where }),
  ], snapshot);
  return paginated(rows.map(toVehicleRow), total, page, pageSize);
}

const vehicleAuditActions = {
  APPROVE: "ADMIN_APPROVE_VEHICLE",
  REJECT: "ADMIN_REJECT_VEHICLE",
  OFF_SHELF: "ADMIN_OFFSHELF_VEHICLE",
} as const;

export async function moderateVehicle(
  actor: AuthActor | null | undefined,
  vehicleId: string,
  input: AdminModerateVehicleInput,
  now: Date = new Date(),
): Promise<AdminVehicleRowDto> {
  assertCan(actor, "admin:moderate_vehicle");
  return prisma.$transaction(async (tx) => {
    const where = { id: vehicleId, deletedAt: null };
    if (!await tx.vehicle.findFirst({ where, select: { id: true } })) throw notFound("该车辆不存在");
    await expireStaleReservationsForVehicle(tx, vehicleId, now);
    const current = await tx.vehicle.findFirst({ where, select: { status: true } });
    if (!current) throw notFound("该车辆不存在");

    const { action } = input;
    if (action !== "APPROVE" && (current.status === "RESERVED" || current.status === "SOLD")) {
      throw conflict(action === "REJECT"
        ? "当前车辆已有生效预订或已成交，无法直接驳回"
        : "当前车辆已有生效预订或已成交，无法强制下架");
    }

    // The moderation schema requires a reason for rejections.
    const reason = action === "REJECT" ? input.reason!.trim() : input.reason?.trim() ?? null;
    const updates = {
      APPROVE: { moderationStatus: "APPROVED", anomalyReason: null },
      REJECT: { moderationStatus: "REJECTED", anomalyReason: reason },
      OFF_SHELF: { status: "OFF_SHELF" },
    } satisfies Record<AdminModerateVehicleInput["action"], Prisma.VehicleUpdateInput>;
    const row = await tx.vehicle.update({ where, data: updates[action], select: vehicleSelect });
    if (action !== "APPROVE") {
      await tx.reservation.updateMany({
        where: { vehicleId, status: "PENDING" },
        data: { status: "REJECTED" },
      });
    }
    await writeAuditLog(
      tx, actor, vehicleAuditActions[action], "Vehicle", vehicleId,
      action === "APPROVE" ? undefined : { reason },
    );
    return toVehicleRow(row);
  });
}

const userRoleFilters = {
  ALL: {},
  ADMIN: { isAdmin: true },
  SELLER: { isSeller: true, isAdmin: false },
  BUYER: { canBuy: true, isSeller: false, isAdmin: false },
} satisfies Record<AdminUsersQueryInput["role"], Prisma.UserWhereInput>;

export async function listAdminUsers(
  actor: AuthActor | null | undefined,
  { q, role, status, page, pageSize }: AdminUsersQueryInput,
): Promise<AdminPaginatedResult<AdminUserRowDto>> {
  assertCan(actor, "admin:manage_user");
  const search = q ? containsLiteral(q) : undefined;
  const where: Prisma.UserWhereInput = {
    ...userRoleFilters[role],
    ...(status !== "ALL" && { status }),
    ...(search && { OR: [{ name: search }, { email: search }] }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({
      where, select: userSelect, orderBy: [...newestFirst], skip: (page - 1) * pageSize, take: pageSize,
    }),
    prisma.user.count({ where }),
  ], snapshot);
  return paginated(rows.map(toUserRow), total, page, pageSize);
}

export async function updateUserStatus(
  actor: AuthActor | null | undefined,
  targetUserId: string,
  input: AdminManageUserInput,
): Promise<AdminUserRowDto> {
  assertCan(actor, "admin:manage_user");
  return prisma.$transaction(async (tx) => {
    const where = { id: targetUserId };
    // Hold the target row lock through session revocation and the audit write.
    const [target] = await tx.$queryRaw<Array<{ isAdmin: boolean }>>`
      SELECT "isAdmin" FROM "User" WHERE id = ${targetUserId} FOR UPDATE
    `;
    if (!target) throw notFound("该用户不存在");
    if (targetUserId === actor.userId) throw forbidden("不能修改当前管理员自身账号状态");
    if (target.isAdmin) throw forbidden("不能封禁或修改管理员账号状态");

    const row = await tx.user.update({ where, data: { status: input.status }, select: userSelect });
    const banned = input.status === "BANNED";
    const revokedSessions = banned ? (await tx.session.deleteMany({ where: { userId: targetUserId } })).count : 0;
    await writeAuditLog(tx, actor, banned ? "ADMIN_BAN_USER" : "ADMIN_UNBAN_USER", "User", targetUserId, {
      reason: input.reason?.trim() ?? null,
      revokedSessions,
    });
    return toUserRow(row);
  });
}

export async function listAdminAuditLogs(
  actor: AuthActor | null | undefined,
  { q, action, page, pageSize }: AdminAuditQueryInput,
): Promise<AdminPaginatedResult<AdminAuditLogRowDto>> {
  assertCan(actor, "admin:audit_read");
  const search = q ? containsLiteral(q) : undefined;
  const where: Prisma.AuditLogWhereInput = {
    ...(action && action !== "ALL" && {
      action: action.endsWith("*") ? { startsWith: escapeLike(action.slice(0, -1)) } : action,
    }),
    ...(search && { OR: [
      { action: search }, { targetType: search }, { targetId: search },
      { actor: { OR: [{ name: search }, { email: search }] } },
    ] }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where, include: { actor: { select: personSelect } },
      orderBy: [...newestFirst], skip: (page - 1) * pageSize, take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ], snapshot);
  const items = rows.map(({ actor, metadata, createdAt, ...row }): AdminAuditLogRowDto => ({
    ...row,
    actorName: actor?.name ?? null,
    actorEmail: actor?.email ?? null,
    metadata: metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata : null,
    createdAt: createdAt.toISOString(),
  }));
  return paginated(items, total, page, pageSize);
}

const vehicleCsvHeaders = [
  "车辆ID", "标题", "品牌", "车型", "挂牌价(元)", "原价(元)", "车龄(月)", "电池类型", "电池健康(%)",
  "续航(km)", "牌照类型", "交割校区", "车辆状态", "审核状态", "卖家姓名", "卖家邮箱", "发布时间(北京时间)",
];
const orderCsvHeaders = [
  "预约ID", "车辆ID", "车辆标题", "品牌型号", "交割校区", "预约状态", "挂牌价(元)", "成交价(元)",
  "买家姓名", "买家邮箱", "卖家姓名", "卖家邮箱", "预约看车时间", "创建时间", "完成时间",
];

async function readVehicleCsvRows(cutoff: Date | undefined) {
  const rows = await prisma.vehicle.findMany({
    where: { deletedAt: null, createdAt: cutoff && { gte: cutoff } },
    orderBy: [...newestFirst],
    select: {
      id: true, title: true, brand: true, model: true, askingPrice: true, originalPrice: true,
      ageMonths: true, batteryType: true, batteryHealth: true, rangeKm: true, licenseType: true,
      campusZone: true, status: true, moderationStatus: true, createdAt: true,
      seller: { select: personSelect },
    },
  });
  return rows.map((row) => [
    row.id, row.title, row.brand, row.model, row.askingPrice, row.originalPrice, row.ageMonths,
    row.batteryType, row.batteryHealth, row.rangeKm, row.licenseType, row.campusZone, row.status,
    row.moderationStatus, row.seller.name, row.seller.email, formatDateTimeShanghai(row.createdAt),
  ]);
}

async function readOrderCsvRows(cutoff: Date | undefined, now: Date) {
  const rows = await prisma.reservation.findMany({
    where: { vehicle: { deletedAt: null }, createdAt: cutoff && { gte: cutoff } },
    orderBy: [...newestFirst],
    select: {
      id: true,
      vehicleId: true,
      status: true,
      expiresAt: true,
      agreedPrice: true,
      scheduledAt: true,
      createdAt: true,
      completedAt: true,
      buyer: { select: personSelect },
      vehicle: { select: {
        title: true, brand: true, model: true, campusZone: true, askingPrice: true,
        seller: { select: personSelect },
      } },
    },
  });
  return rows.map(({ vehicle, buyer, ...row }) => [
    row.id,
    row.vehicleId,
    vehicle.title,
    `${vehicle.brand} ${vehicle.model}`,
    vehicle.campusZone,
    getEffectiveReservationStatus(row, now),
    vehicle.askingPrice,
    row.agreedPrice,
    buyer.name,
    buyer.email,
    vehicle.seller.name,
    vehicle.seller.email,
    formatDateTimeShanghai(row.scheduledAt),
    formatDateTimeShanghai(row.createdAt),
    row.completedAt ? formatDateTimeShanghai(row.completedAt) : null,
  ]);
}

export async function exportAdminCsv(
  actor: AuthActor | null | undefined,
  { type, range }: AdminExportInput,
  now: Date = new Date(),
): Promise<{ filename: string; csv: string; rowCount: number }> {
  assertCan(actor, "admin:export_csv");
  const date = formatDateKeyShanghai(now);
  const cutoff = range === "all" ? undefined : new Date(
    Date.parse(`${date}T00:00:00+08:00`) - (Number.parseInt(range, 10) - 1) * 86_400_000,
  );
  const rows = type === "vehicles" ? await readVehicleCsvRows(cutoff) : await readOrderCsvRows(cutoff, now);
  const csv = toCsvWithBom(type === "vehicles" ? vehicleCsvHeaders : orderCsvHeaders, rows);
  const rowCount = rows.length;
  await writeAuditLog(prisma, actor, "ADMIN_EXPORT_CSV", "Export", type, { type, range, rowCount });
  return { filename: `xjtlu-${type}-${date}.csv`, csv, rowCount };
}
