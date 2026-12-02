import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Prisma, ReservationStatus, VehicleStatus } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getImage } from "@/app/api/v1/images/[id]/route";
import { ApiError } from "@/lib/api/errors";
import type { AuthActor } from "@/lib/auth/policy";
import { stripJpegMetadata } from "@/lib/images/jpeg-strip";
import { prisma } from "@/lib/prisma";
import { maskDisplayName } from "@/lib/utils";
import { toggleFavorite } from "@/server/services/favorite.service";
import { getVehicleDetail } from "@/server/services/market.service";
import {
  acceptReservation,
  cancelReservation,
  confirmReservationComplete,
  createReservation,
  listBuyerWorkspace,
  listSellerWorkspace,
  rejectReservation,
} from "@/server/services/reservation.service";
import { getUploadedImageBytes, uploadJpegImage } from "@/server/services/upload.service";
import { createVehicle, deleteVehicle, getSellerVehicleForEdit, updateVehicle } from "@/server/services/vehicle.service";

try {
  process.loadEnvFile?.(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const run = `phase3-${randomUUID()}`;
const now = new Date();
const hour = 3_600_000;
const sellerId = `${run}-seller`;
const buyerIds = Array.from({ length: 5 }, (_, i) => `${run}-buyer-${i}`);

function actor(userId: string, activeRole: "SELLER" | "BUYER"): AuthActor {
  return { userId, activeRole, canBuy: true, isSeller: userId === sellerId, isAdmin: false, status: "ACTIVE" };
}

const seller = actor(sellerId, "SELLER");
const buyer = actor(buyerIds[0], "BUYER");
const vehicleInput = {
  title: "Phase 3 integration e-bike",
  brand: run,
  model: "Test Model",
  originalPrice: 2200,
  askingPrice: 1200,
  purchaseYear: 2025,
  ageMonths: 12,
  batteryType: "LITHIUM",
  batteryHealth: 90,
  rangeKm: 45,
  licenseType: "GREEN_PLATE",
  accessories: [],
  campusZone: "WENXING",
  pickupLandmark: "North Gate",
  description: "Integration test listing",
  images: ["/seed-images/ebike-01.jpg"],
} satisfies Omit<Prisma.VehicleUncheckedCreateInput, "sellerId">;

function makeVehicle(key: string, status: VehicleStatus = "AVAILABLE") {
  return prisma.vehicle.create({
    data: { ...vehicleInput, id: `${run}-vehicle-${key}`, sellerId, status, createdAt: now },
  });
}

function reservationForm(vehicleId: string) {
  return {
    vehicleId,
    scheduledAt: new Date(now.getTime() + hour).toISOString(),
    pickupLandmark: "North Gate",
    buyerNote: "",
  };
}

function seedReservation(
  vehicleId: string,
  buyerId: string,
  status: ReservationStatus = "PENDING",
  offset = hour,
) {
  const form = reservationForm(vehicleId);
  return prisma.reservation.create({
    data: {
      ...form,
      buyerId,
      status,
      scheduledAt: new Date(form.scheduledAt),
      expiresAt: new Date(now.getTime() + offset),
      acceptedAt: status === "ACCEPTED" ? new Date(now.getTime() - hour) : null,
    },
  });
}

describe.runIf(Boolean(process.env.DATABASE_URL))("Phase 3 workflow against PostgreSQL", () => {
  beforeAll(async () => {
    await prisma.user.createMany({
      data: [sellerId, ...buyerIds].map((id) => ({
        id,
        email: `${id}@example.test`,
        passwordHash: "unused-in-tests",
        name: id,
        isSeller: id === sellerId,
        studentVerified: true,
        contactWechat: `${id}-wechat`,
        contactPhone: "12345678901",
      })),
    });
  }, 30_000);

  afterAll(async () => {
    const userIds = [sellerId, ...buyerIds];
    try {
      const vehicles = await prisma.vehicle.findMany({ where: { sellerId }, select: { id: true } });
      const vehicleIds = vehicles.map(({ id }) => id);
      await prisma.$transaction([
        prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } }),
        prisma.analyticsEvent.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { vehicleId: { in: vehicleIds } }] } }),
        prisma.reservation.deleteMany({ where: { vehicleId: { in: vehicleIds } } }),
        prisma.favorite.deleteMany({ where: { vehicleId: { in: vehicleIds } } }),
        prisma.uploadedImage.deleteMany({ where: { uploaderId: { in: userIds } } }),
        prisma.vehicle.deleteMany({ where: { id: { in: vehicleIds } } }),
        prisma.user.deleteMany({ where: { id: { in: userIds } } }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  }, 30_000);

  it("accepts exactly one of five concurrent requests and rejects the competing pending rows", async () => {
    const vehicle = await makeVehicle("race");
    const reservations = await Promise.all(buyerIds.map((id) => seedReservation(vehicle.id, id)));
    const results = await Promise.allSettled(reservations.map(({ id }) => acceptReservation(seller, id, now)));
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((result) => result.status === "rejected");
    expect(rejected).toHaveLength(4);
    for (const { reason } of rejected) {
      expect(reason).toBeInstanceOf(ApiError);
      expect(reason.status).toBe(409);
    }

    const rows = await prisma.reservation.findMany({ where: { vehicleId: vehicle.id } });
    expect(rows.map(({ status }) => status).sort()).toEqual(["ACCEPTED", ...Array(4).fill("REJECTED")]);
    await expect(prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } })).resolves.toMatchObject({ status: "RESERVED" });
  }, 30_000);

  it("reads an expired acceptance as available and clears it before accepting a new request", async () => {
    const vehicle = await makeVehicle("expired", "RESERVED");
    const stale = await seedReservation(vehicle.id, buyer.userId, "ACCEPTED", -1);
    const pending = await seedReservation(vehicle.id, buyerIds[1]);

    const [buyerWorkspace, sellerWorkspace, marketDetail] = await Promise.all([
      listBuyerWorkspace(buyer, now),
      listSellerWorkspace(seller, now),
      getVehicleDetail(vehicle.id, null, now),
    ]);
    expect(buyerWorkspace.reservations.find(({ id }) => id === stale.id)).toMatchObject({
      status: "EXPIRED",
      rawStatus: "ACCEPTED",
      vehicle: { status: "AVAILABLE" },
      counterparty: { name: maskDisplayName(sellerId), unlockedContact: null },
    });
    expect(sellerWorkspace.vehicles.find(({ id }) => id === vehicle.id)).toMatchObject({
      status: "AVAILABLE", hasAcceptedReservation: false, pendingReservationCount: 1,
    });
    expect(marketDetail?.status).toBe("AVAILABLE");
    expect(marketDetail?.seller.name).toBe(maskDisplayName(sellerId));

    await expect(acceptReservation(seller, pending.id, now)).resolves.toMatchObject({ status: "ACCEPTED" });
    await expect(prisma.reservation.findUniqueOrThrow({ where: { id: stale.id } })).resolves.toMatchObject({ status: "EXPIRED" });
    await expect(prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } })).resolves.toMatchObject({ status: "RESERVED" });
  }, 30_000);

  it("enforces role separation, unlocks contact during acceptance, and records completion", async () => {
    const vehicle = await makeVehicle("lifecycle");
    const form = reservationForm(vehicle.id);
    await expect(createReservation(actor(sellerId, "BUYER"), form, now)).rejects.toMatchObject({ status: 403 });
    await expect(createReservation(seller, form, now)).rejects.toMatchObject({ status: 403 });
    await expect(listBuyerWorkspace(seller, now)).rejects.toMatchObject({ status: 403 });
    await expect(createReservation(buyer, { ...form, scheduledAt: "invalid" }, now)).rejects.toMatchObject({ status: 422 });

    const created = await createReservation(buyer, form, now);
    expect(created).toMatchObject({
      status: "PENDING",
      counterparty: { name: maskDisplayName(sellerId), unlockedContact: null },
    });
    await expect(cancelReservation(seller, created.id, now)).rejects.toMatchObject({ status: 409 });

    const accepted = await acceptReservation(seller, created.id, now);
    expect(accepted.counterparty.name).toBe(buyer.userId);
    expect(accepted.counterparty.unlockedContact).toEqual({ wechat: `${buyer.userId}-wechat`, phone: "12345678901" });
    const workspace = await listBuyerWorkspace(buyer, now);
    const unlockedRow = workspace.reservations.find(({ id }) => id === created.id);
    expect(unlockedRow?.counterparty.name).toBe(sellerId);
    expect(unlockedRow?.counterparty.unlockedContact).toEqual({
      wechat: `${sellerId}-wechat`, phone: "12345678901",
    });

    const completed = await confirmReservationComplete(buyer, created.id, { agreedPrice: 1050 }, now);
    expect(completed).toMatchObject({
      status: "COMPLETED",
      agreedPrice: 1050,
      vehicle: { status: "SOLD" },
      counterparty: { name: maskDisplayName(sellerId), unlockedContact: null },
    });
    await expect(prisma.reservation.findUniqueOrThrow({ where: { id: created.id } })).resolves.toMatchObject({
      agreedPrice: 1050, completedAt: now,
    });
    await expect(prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } })).resolves.toMatchObject({ status: "SOLD" });
    await expect(prisma.analyticsEvent.count({
      where: { vehicleId: vehicle.id, userId: buyer.userId, eventType: "COMPLETE_DEAL", visitorKey: `user:${buyer.userId}` },
    })).resolves.toBe(1);
  }, 30_000);

  it("serializes duplicate creates and rolls back the vehicle update when acceptance fails", async () => {
    const vehicle = await makeVehicle("duplicates");
    const form = reservationForm(vehicle.id);
    const results = await Promise.allSettled([createReservation(buyer, form, now), createReservation(buyer, form, now)]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.find(({ status }) => status === "rejected")).toMatchObject({ reason: { status: 409 } });
    const rows = await prisma.reservation.findMany({ where: { vehicleId: vehicle.id } });
    expect(rows).toHaveLength(1);
    await rejectReservation(seller, rows[0].id, now);
    await expect(acceptReservation(seller, rows[0].id, now)).rejects.toMatchObject({ status: 409 });
    await expect(prisma.vehicle.findUniqueOrThrow({ where: { id: vehicle.id } })).resolves.toMatchObject({ status: "AVAILABLE" });
    const next = await createReservation(buyer, form, now);
    await acceptReservation(seller, next.id, now);
    await expect(cancelReservation(seller, next.id, now)).resolves.toMatchObject({
      status: "CANCELLED", vehicle: { status: "AVAILABLE" }, counterparty: { unlockedContact: null },
    });
  }, 30_000);

  it("toggles favorites, rejects pending reservations when a vehicle is taken off shelf, and soft deletes it", async () => {
    const vehicle = await createVehicle(seller, { ...vehicleInput, images: [...vehicleInput.images, ...vehicleInput.images] }, now);
    expect(vehicle.images).toEqual(vehicleInput.images);
    // Approval may depend on the existing database's age-band peers.
    await prisma.vehicle.update({ where: { id: vehicle.id }, data: { moderationStatus: "APPROVED" } });
    await expect(toggleFavorite(actor(sellerId, "BUYER"), vehicle.id)).rejects.toMatchObject({ status: 403 });
    await expect(toggleFavorite(buyer, vehicle.id)).resolves.toEqual({ vehicleId: vehicle.id, isFavorited: true, favoriteCount: 1 });
    await expect(getSellerVehicleForEdit(seller, vehicle.id, now)).resolves.toMatchObject({ favoriteCount: 1 });
    await expect(toggleFavorite(buyer, vehicle.id)).resolves.toEqual({ vehicleId: vehicle.id, isFavorited: false, favoriteCount: 0 });

    const pending = await createReservation(buyer, reservationForm(vehicle.id), now);
    await expect(updateVehicle(seller, vehicle.id, { status: "OFF_SHELF" }, now)).resolves.toMatchObject({
      status: "OFF_SHELF", pendingReservationCount: 0,
    });
    await expect(prisma.reservation.findUniqueOrThrow({ where: { id: pending.id } })).resolves.toMatchObject({ status: "REJECTED" });
    await expect(deleteVehicle(seller, vehicle.id, now)).resolves.toEqual({ id: vehicle.id, deleted: true });
    await expect(getSellerVehicleForEdit(seller, vehicle.id, now)).resolves.toBeNull();
  }, 30_000);

  it("stores and serves a real JPEG after removing EXIF and its GPS IFD", async () => {
    const original = await readFile(new URL("../../public/seed-images/ebike-01.jpg", import.meta.url));
    // Little-endian TIFF with a root GPS IFD pointer at tag 0x8825.
    const tiff = Buffer.from(
      "49492a0008000000" + "010025880400010000001a00000000000000" +
      "01001b000700080000002c00000000000000" + "41534349490000004750530000000000",
      "hex",
    );
    const exif = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
    const header = Buffer.alloc(4);
    header.writeUInt16BE(0xffe1);
    header.writeUInt16BE(exif.length + 2, 2);
    const dirty = Buffer.concat([original.subarray(0, 2), header, exif, original.subarray(2)]);
    expect(dirty.includes("Exif")).toBe(true);
    expect(dirty.includes("GPS")).toBe(true);

    await expect(uploadJpegImage(seller, dirty, "image/png")).rejects.toMatchObject({ status: 415 });
    const image = await uploadJpegImage(seller, dirty, " IMAGE/JPG ; charset=binary");
    const stored = await prisma.uploadedImage.findUniqueOrThrow({ where: { id: image.id } });
    const bytes = Buffer.from(stored.data);
    expect(bytes.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    expect(bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
    expect(bytes.includes("Exif")).toBe(false);
    expect(bytes.includes("GPS")).toBe(false);
    expect(bytes).toEqual(stripJpegMetadata(original));
    expect(image).toMatchObject({ url: `/api/v1/images/${image.id}`, mimeType: "image/jpeg", sizeBytes: bytes.length });
    await expect(getUploadedImageBytes(image.id)).resolves.toEqual({ data: stored.data, sizeBytes: stored.sizeBytes });
    await expect(getUploadedImageBytes("invalid/id")).resolves.toBeNull();

    const request = new NextRequest(`http://localhost${image.url}`);
    const response = await getImage(request, { params: Promise.resolve({ id: image.id }) });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
  }, 30_000);
});
