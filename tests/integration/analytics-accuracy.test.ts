import { randomUUID } from "node:crypto";
import type { AnalyticsEventType, Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as exportRoute } from "@/app/api/v1/admin/export/route";
import type { AuthActor } from "@/lib/auth/policy";
import { generateSessionToken, hashSessionToken, resolveSessionByToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatDateKeyShanghai } from "@/lib/utils";
import { adminAuditQuerySchema, adminUsersQuerySchema, adminVehiclesQuerySchema } from "@/lib/validation/admin";
import {
  exportAdminCsv,
  listAdminAuditLogs,
  listAdminUsers,
  listAdminVehicles,
  moderateVehicle,
  updateUserStatus,
} from "@/server/services/admin.service";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";
import { acceptReservation, confirmReservationComplete, createReservation } from "@/server/services/reservation.service";
import { getSellerDashboardAnalytics } from "@/server/services/seller-analytics.service";

try {
  process.loadEnvFile?.(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const run = `phase4-${randomUUID()}`;
const sellerId = `${run}-seller`;
const adminId = `${run}-admin`;
const otherAdminId = `${run}-other-admin`;
const buyerIds = Array.from({ length: 4 }, (_, index) => `${run}-buyer-${index}`);
const userIds = [sellerId, adminId, otherAdminId, ...buyerIds];
const dayMs = 86_400_000;
const hourMs = 3_600_000;

function actor(userId: string, activeRole: AuthActor["activeRole"]): AuthActor {
  return {
    userId, activeRole, canBuy: true, isSeller: userId === sellerId,
    isAdmin: userId === adminId || userId === otherAdminId, status: "ACTIVE",
  };
}

const seller = actor(sellerId, "SELLER");
const admin = actor(adminId, "ADMIN");
const buyer = actor(buyerIds[0], "BUYER");

function vehicle(key: string, createdAt: Date, overrides: Partial<Prisma.VehicleUncheckedCreateInput> = {}) {
  return prisma.vehicle.create({
    data: {
      id: `${run}-vehicle-${key}`,
      sellerId,
      title: `${run} ${key}`,
      brand: run,
      model: "Analytics",
      originalPrice: 4000,
      askingPrice: 3200,
      purchaseYear: 2025,
      ageMonths: 12,
      batteryType: "LITHIUM",
      batteryHealth: 90,
      rangeKm: 45,
      licenseType: "GREEN_PLATE",
      accessories: [],
      campusZone: "SIP_NORTH",
      pickupLandmark: "North Gate",
      description: "Phase 4 analytics fixture",
      images: [],
      createdAt,
      ...overrides,
    },
  });
}

function reservationForm(vehicleId: string, now: Date) {
  return {
    vehicleId,
    scheduledAt: new Date(now.getTime() + hourMs).toISOString(),
    pickupLandmark: "North Gate",
    buyerNote: "",
  };
}

async function createTestSession(user: AuthActor) {
  const token = generateSessionToken();
  await prisma.session.create({
    data: {
      tokenHash: hashSessionToken(token), userId: user.userId, activeRole: user.activeRole,
      expiresAt: new Date(Date.now() + hourMs),
    },
  });
  return token;
}

describe.runIf(Boolean(process.env.DATABASE_URL))("Phase 4 analytics and governance against PostgreSQL", () => {
  beforeAll(async () => {
    await prisma.user.createMany({
      data: userIds.map((id) => ({
        id, name: id, email: `${id}@example.test`, passwordHash: `${id}-private-hash`,
        contactWechat: `${id}-private-wechat`, contactPhone: `${id}-private-phone`,
        studentVerified: true, isSeller: id === sellerId, isAdmin: id === adminId || id === otherAdminId,
      })),
    });
  }, 30_000);

  afterAll(async () => {
    try {
      await prisma.$transaction([
        prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } }),
        prisma.analyticsEvent.deleteMany({
          where: { OR: [{ userId: { in: userIds } }, { vehicle: { sellerId } }] },
        }),
        prisma.favorite.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { vehicle: { sellerId } }] } }),
        prisma.reservation.deleteMany({ where: { OR: [{ buyerId: { in: userIds } }, { vehicle: { sellerId } }] } }),
        prisma.session.deleteMany({ where: { userId: { in: userIds } } }),
        prisma.vehicle.deleteMany({ where: { sellerId } }),
        prisma.user.deleteMany({ where: { id: { in: userIds } } }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  }, 30_000);

  it("matches the hand-calculated seller dashboard for views, reservations and completed deals", async () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    const yesterday = new Date(now.getTime() - dayMs);
    const todayView = new Date("2026-11-30T23:30:00.000Z");
    const [first, second, available] = await Promise.all([
      vehicle("first-sale", new Date(now.getTime() - 5 * dayMs), { status: "SOLD" }),
      vehicle("second-sale", new Date(now.getTime() - 10 * dayMs), { status: "SOLD" }),
      vehicle("available", now),
    ]);

    await prisma.reservation.createMany({
      data: [
        { listing: first, buyerId: buyerIds[0], completedAt: yesterday, agreedPrice: 2000 },
        { listing: second, buyerId: buyerIds[2], completedAt: now, agreedPrice: 3000 },
      ].map(({ listing, buyerId, completedAt, agreedPrice }) => ({
        vehicleId: listing.id, buyerId, agreedPrice, completedAt, status: "COMPLETED",
        scheduledAt: completedAt, expiresAt: new Date(completedAt.getTime() + hourMs),
        createdAt: new Date(completedAt.getTime() - hourMs),
        buyerNote: "", pickupLandmark: "North Gate",
      })),
    });
    const favorites = [
      { vehicleId: first.id, userId: buyerIds[0] },
      { vehicleId: first.id, userId: buyerIds[1] },
      { vehicleId: second.id, userId: buyerIds[3] },
    ];
    await prisma.favorite.createMany({ data: favorites.map((row) => ({ ...row, createdAt: yesterday })) });

    function event(eventType: AnalyticsEventType, vehicleId: string, userId: string, createdAt = todayView) {
      return { eventType, vehicleId, userId, visitorKey: `user:${userId}`, createdAt };
    }
    const duplicateView = event("VIEW_LISTING", first.id, buyerIds[0]);
    const duplicateRequest = event("CREATE_RESERVATION", second.id, buyerIds[2]);
    await prisma.analyticsEvent.createMany({
      data: [
        duplicateView, duplicateView, { ...duplicateView, createdAt: yesterday },
        event("VIEW_LISTING", first.id, buyerIds[1]),
        event("VIEW_LISTING", first.id, sellerId),
        event("VIEW_LISTING", second.id, buyerIds[1]),
        event("VIEW_LISTING", second.id, buyerIds[2]),
        event("VIEW_LISTING", available.id, buyerIds[3], new Date(now.getTime() + 1)),
        ...favorites.map(({ vehicleId, userId }) => event("FAVORITE", vehicleId, userId, yesterday)),
        event("CREATE_RESERVATION", first.id, buyerIds[0], yesterday),
        duplicateRequest, duplicateRequest,
        event("COMPLETE_DEAL", first.id, buyerIds[0], yesterday),
        event("COMPLETE_DEAL", second.id, buyerIds[2], now),
      ],
    });

    const result = await getSellerDashboardAnalytics(seller, now);
    expect(result.kpis).toMatchObject({
      totalListings: 3, activeListings: 1, reservedListings: 0, soldListings: 2, facilitatedGmv: 5000,
      totalViews: 4, totalFavorites: 3, totalReservations: 2, viewToReservationRate: 50, sellerMedianDaysToSell: 7,
    });
    expect(result.vehicles).toMatchObject([
      { id: available.id, viewCount: 0, viewToReservationRate: null, daysListed: 0, daysToSell: null },
      { id: first.id, viewCount: 2, favoriteCount: 2, reservationCount: 1, viewToReservationRate: 50, daysToSell: 4 },
      { id: second.id, viewCount: 2, favoriteCount: 1, reservationCount: 1, viewToReservationRate: 50, daysToSell: 10 },
    ]);
    expect(result.priceComparison.map(({ vehicleId }) => vehicleId)).toEqual([available.id, first.id, second.id]);
    expect(result.funnel.map(({ count }) => count)).toEqual([4, 3, 2, 2]);
    expect(result.dailyActivity).toHaveLength(30);
    expect(result.dailyActivity[0]).toEqual({ date: "2026-11-02", views: 0, reservations: 0 });
    expect(result.dailyActivity.slice(-2)).toEqual([
      { date: "2026-11-30", views: 1, reservations: 1 },
      { date: "2026-12-01", views: 4, reservations: 2 },
    ]);
    await expect(getSellerDashboardAnalytics(buyer, now)).rejects.toMatchObject({ status: 403 });
  }, 30_000);

  it("updates every linked admin dashboard metric after a real reservation completes", async () => {
    // Use a fixed Shanghai day so writes from other integration suites stay outside this snapshot.
    const t1 = new Date("2026-01-12T02:00:00.000Z");
    const t2 = new Date(t1.getTime() + 1000);
    const listing = await vehicle("live-deal", new Date(t1.getTime() - 3 * dayMs));
    const before = await getAdminDashboardAnalytics(admin, "30d", t1);
    const request = await createReservation(buyer, reservationForm(listing.id, t2), t2);
    await acceptReservation(seller, request.id, t2);
    await confirmReservationComplete(buyer, request.id, { agreedPrice: 2450 }, t2);
    const after = await getAdminDashboardAnalytics(admin, "30d", t2);

    expect(after.kpis.completedDeals.current).toBe(before.kpis.completedDeals.current + 1);
    expect(after.kpis.facilitatedGmv.current).toBe(before.kpis.facilitatedGmv.current + 2450);
    expect(after.kpis.activeListings.current).toBe(before.kpis.activeListings.current - 1);
    const today = formatDateKeyShanghai(t2);
    const beforeToday = before.trend.find(({ date }) => date === today)!;
    const afterToday = after.trend.find(({ date }) => date === today)!;
    expect(afterToday.completedDeals).toBe(beforeToday.completedDeals + 1);
    expect(afterToday.facilitatedGmv).toBe(beforeToday.facilitatedGmv + 2450);

    for (const key of ["RESERVATION", "COMPLETED"] as const) {
      expect(after.funnel.find((step) => step.key === key)?.count)
        .toBe(before.funnel.find((step) => step.key === key)!.count + 1);
    }
    expect(after.ageRetention.sampleSize).toBe(before.ageRetention.sampleSize + 1);
    expect(after.campusSupplyDemand.find(({ campusZone }) => campusZone === listing.campusZone)?.completedDeals)
      .toBe(before.campusSupplyDemand.find(({ campusZone }) => campusZone === listing.campusZone)!.completedDeals + 1);
  }, 30_000);

  it("audits moderation, revokes all banned-user sessions immediately and exports private-field-free CSV", async () => {
    const moderationBuyer = actor(buyerIds[3], "BUYER");
    const now = new Date();
    const formulaTitle = "=CMD|' /C calc'!A0";
    const listing = await vehicle("moderation", now, {
      title: formulaTitle, moderationStatus: "PENDING_REVIEW", anomalyReason: "Fixture anomaly",
    });
    await expect(moderateVehicle(moderationBuyer, listing.id, { action: "APPROVE" }, now)).rejects.toMatchObject({ status: 403 });
    await expect(moderateVehicle(admin, listing.id, { action: "APPROVE" }, now))
      .resolves.toMatchObject({ moderationStatus: "APPROVED", anomalyReason: null });
    const pending = await createReservation(moderationBuyer, reservationForm(listing.id, now), now);
    await expect(moderateVehicle(admin, listing.id, { action: "REJECT", reason: "  Test rejection  " }, now))
      .resolves.toMatchObject({ moderationStatus: "REJECTED", anomalyReason: "Test rejection" });
    await expect(prisma.reservation.findUniqueOrThrow({ where: { id: pending.id } }))
      .resolves.toMatchObject({ status: "REJECTED" });

    const tokens = await Promise.all([createTestSession(moderationBuyer), createTestSession(moderationBuyer)]);
    for (const token of tokens) {
      await expect(resolveSessionByToken(token)).resolves.toMatchObject({ actor: { userId: moderationBuyer.userId } });
    }
    await expect(updateUserStatus(admin, moderationBuyer.userId, { status: "BANNED", reason: "  Test ban  " }))
      .resolves.toMatchObject({ status: "BANNED" });
    for (const token of tokens) await expect(resolveSessionByToken(token)).resolves.toBeNull();
    await expect(prisma.session.count({ where: { userId: moderationBuyer.userId } })).resolves.toBe(0);
    await expect(updateUserStatus(admin, otherAdminId, { status: "BANNED" })).rejects.toMatchObject({ status: 403 });
    await expect(updateUserStatus(admin, adminId, { status: "BANNED" })).rejects.toMatchObject({ status: 403 });

    const filteredVehicles = await listAdminVehicles(admin, adminVehiclesQuerySchema.parse({
      q: sellerId.toUpperCase(), moderationStatus: "REJECTED", status: "AVAILABLE",
    }));
    expect(filteredVehicles).toMatchObject({ total: 1, items: [{ id: listing.id, sellerEmail: `${sellerId}@example.test` }] });
    await expect(listAdminVehicles(admin, adminVehiclesQuerySchema.parse({ q: `${sellerId}%` })))
      .resolves.toMatchObject({ total: 0 });
    const users = await listAdminUsers(admin, adminUsersQuerySchema.parse({ q: run, role: "BUYER", status: "BANNED" }));
    expect(users).toMatchObject({ total: 1, items: [{ id: moderationBuyer.userId, vehicleCount: 0, reservationCount: 1 }] });
    for (const row of [...filteredVehicles.items, ...users.items]) {
      for (const field of ["contactWechat", "contactPhone", "passwordHash"]) expect(row).not.toHaveProperty(field);
    }

    const cutoff = Date.parse(`${formatDateKeyShanghai(now)}T00:00:00+08:00`) - 6 * dayMs;
    const atCutoff = await vehicle("csv-cutoff", new Date(cutoff));
    const beforeCutoff = await vehicle("csv-old", new Date(cutoff - 1));
    const deleted = await vehicle("csv-deleted", now, { deletedAt: now });
    const vehicleExport = await exportAdminCsv(admin, { type: "vehicles", range: "7d" }, now);
    const orderExport = await exportAdminCsv(admin, { type: "orders", range: "7d" }, now);
    expect(vehicleExport.filename).toBe(`xjtlu-vehicles-${formatDateKeyShanghai(now)}.csv`);
    expect(vehicleExport.csv).toContain(atCutoff.id);
    expect(vehicleExport.csv).not.toContain(beforeCutoff.id);
    expect(vehicleExport.csv).not.toContain(deleted.id);
    expect(orderExport.csv).toContain(`${pending.id},${listing.id}`);
    for (const { csv } of [vehicleExport, orderExport]) {
      expect(csv.startsWith("\uFEFF")).toBe(true);
      expect(csv).toContain(`,'${formulaTitle},`);
      for (const marker of ["contactWechat", "contactPhone", "passwordHash", "-private-wechat", "-private-phone", "-private-hash"]) {
        expect(csv).not.toContain(marker);
      }
    }

    const logs = await listAdminAuditLogs(admin, adminAuditQuerySchema.parse({ action: "ADMIN_*", q: adminId }));
    expect(logs.total).toBe(5);
    expect(logs.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: "ADMIN_APPROVE_VEHICLE", targetId: listing.id }),
      expect.objectContaining({ action: "ADMIN_REJECT_VEHICLE", targetId: listing.id, metadata: { reason: "Test rejection" } }),
      expect.objectContaining({ action: "ADMIN_BAN_USER", targetId: moderationBuyer.userId, metadata: { reason: "Test ban", revokedSessions: 2 } }),
      expect.objectContaining({
        action: "ADMIN_EXPORT_CSV", targetType: "Export", targetId: "vehicles",
        metadata: { type: "vehicles", range: "7d", rowCount: vehicleExport.rowCount },
      }),
      expect.objectContaining({
        action: "ADMIN_EXPORT_CSV", targetType: "Export", targetId: "orders",
        metadata: { type: "orders", range: "7d", rowCount: orderExport.rowCount },
      }),
    ]));

    const adminToken = await createTestSession(admin);
    const response = await exportRoute(new NextRequest("http://localhost/api/v1/admin/export", {
      method: "POST",
      headers: {
        host: "localhost", origin: "http://localhost", "content-type": "application/json",
        cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
      },
      body: JSON.stringify({ type: "vehicles", range: "7d" }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="xjtlu-vehicles-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(Buffer.from(await response.arrayBuffer()).subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  }, 30_000);
});
