import { describe, expect, it, vi } from "vitest";
import type { AuthActor } from "@/lib/auth/policy";
import { stripJpegMetadata } from "@/lib/images/jpeg-strip";
import { canUnlockContact, getEffectiveReservationStatus } from "@/lib/reservations/status";
import {
  confirmReservationSchema,
  createReservationSchema,
  favoriteToggleSchema,
  pricingSuggestionQuerySchema,
  vehicleCreateSchema,
  vehicleUpdateSchema,
} from "@/lib/validation/transaction";
import { readCompletedDeals, readMarketPricePeers } from "@/server/repositories/analytics.repository";
import { getPricingSuggestion } from "@/server/services/vehicle.service";

vi.mock("@/server/repositories/analytics.repository", () => ({
  readMarketPricePeers: vi.fn(),
  readCompletedDeals: vi.fn(),
}));

describe("transaction validation", () => {
  it("normalizes prices and accepts only internal vehicle image URLs", () => {
    const input = {
      title: "  Campus e-bike ",
      brand: "Brand",
      model: "Model",
      originalPrice: "2000",
      askingPrice: "1200",
      purchaseYear: "2024",
      ageMonths: "12",
      batteryType: "LITHIUM",
      batteryHealth: "90",
      rangeKm: "45",
      licenseType: "GREEN_PLATE",
      campusZone: "SIP_NORTH",
      pickupLandmark: "North Gate",
      description: "Well maintained e-bike",
      images: ["/seed-images/ebike-01.jpg", "/api/v1/images/image-id_1"],
    };
    expect(vehicleCreateSchema.parse(input)).toMatchObject({
      title: "Campus e-bike", askingPrice: 1200, accessories: [], images: input.images,
    });
    expect(vehicleCreateSchema.safeParse({ ...input, images: ["https://example.com/image.jpg"] }).success).toBe(false);
    expect(vehicleCreateSchema.safeParse({ ...input, images: [] }).success).toBe(false);
  });

  it("preserves omitted fields on patches and rejects empty or locked-state updates", () => {
    expect(vehicleUpdateSchema.parse({ status: "OFF_SHELF" })).toStrictEqual({ status: "OFF_SHELF" });
    expect(vehicleUpdateSchema.parse({ accessories: [] })).toStrictEqual({ accessories: [] });
    expect(vehicleUpdateSchema.safeParse({}).success).toBe(false);
    expect(vehicleUpdateSchema.safeParse({ status: "RESERVED" }).success).toBe(false);
  });

  it("validates reservation, confirmation, favorite, and pricing inputs", () => {
    const form = { vehicleId: " vehicle ", scheduledAt: "2026-12-03T12:00:00Z", pickupLandmark: "North Gate" };
    expect(createReservationSchema.parse(form)).toMatchObject({ vehicleId: "vehicle", buyerNote: "" });
    expect(createReservationSchema.safeParse({ ...form, scheduledAt: "invalid" }).success).toBe(false);
    expect(confirmReservationSchema.parse({ agreedPrice: "100" })).toEqual({ agreedPrice: 100 });
    expect(confirmReservationSchema.safeParse({ agreedPrice: 99 }).success).toBe(false);
    expect(confirmReservationSchema.safeParse({ agreedPrice: 200.5 }).success).toBe(false);
    expect(favoriteToggleSchema.safeParse({ vehicleId: " " }).success).toBe(false);
    expect(pricingSuggestionQuerySchema.parse({ brand: "Brand", ageMonths: "12", askingPrice: "" })).toMatchObject({
      ageMonths: 12, askingPrice: undefined,
    });
  });
});

describe("reservation expiry and contact privacy", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const nextMs = new Date(now.getTime() + 1);

  it.each(["PENDING", "ACCEPTED"] as const)("expires %s exactly at the deadline", (status) => {
    expect(getEffectiveReservationStatus({ status, expiresAt: now.toISOString() }, now)).toBe("EXPIRED");
    expect(canUnlockContact({ status, expiresAt: now }, now)).toBe(false);
    expect(getEffectiveReservationStatus({ status, expiresAt: nextMs }, now)).toBe(status);
    expect(canUnlockContact({ status, expiresAt: nextMs }, now)).toBe(status === "ACCEPTED");
  });

  it.each(["REJECTED", "CANCELLED", "EXPIRED", "COMPLETED"] as const)(
    "preserves terminal %s status and keeps contact locked",
    (status) => {
      expect(getEffectiveReservationStatus({ status, expiresAt: now }, now)).toBe(status);
      expect(canUnlockContact({ status, expiresAt: nextMs }, now)).toBe(false);
    },
  );
});

describe("pricing suggestion", () => {
  const seller: AuthActor = {
    userId: "seller", activeRole: "SELLER", isSeller: true, canBuy: true, isAdmin: false, status: "ACTIVE",
  };
  const target = { brand: "Brand", ageMonths: 12 };
  const peers = [900, 1000, 1100].map((price, i) => ({ id: String(i), ...target, price }));

  it.each([
    [449, "LOW"],
    [450, null],
    [1800, null],
    [1801, "HIGH"],
  ] as const)("flags asking price %s using strict peer median thresholds", async (askingPrice, direction) => {
    vi.mocked(readMarketPricePeers).mockResolvedValue(peers);
    vi.mocked(readCompletedDeals).mockResolvedValue([]);
    const result = await getPricingSuggestion(seller, { ...target, askingPrice });
    expect(result.anomalyWarning).toMatchObject({ isAnomaly: direction !== null, direction });
    expect(result.anomalyWarning.reason).toEqual(direction ? expect.stringContaining("¥1000") : null);
    expect(result).toMatchObject({ medianSoldDays: null, soldSampleSize: 0 });
  });

  it("returns the price band without a price comparison when no asking price is provided", async () => {
    vi.mocked(readMarketPricePeers).mockResolvedValue(peers);
    vi.mocked(readCompletedDeals).mockResolvedValue([]);
    const result = await getPricingSuggestion(seller, target);
    expect(result).toMatchObject({
      reference: { diffPercent: null, medianPrice: 1000 },
      suggestedMinPrice: 950,
      suggestedMaxPrice: 1050,
      anomalyWarning: { isAnomaly: false, direction: null, reason: null },
    });
  });

  it("does not flag anomalies when a peer is excluded and too few matches remain", async () => {
    vi.mocked(readMarketPricePeers).mockResolvedValue(peers);
    vi.mocked(readCompletedDeals).mockResolvedValue([]);
    const result = await getPricingSuggestion(seller, { ...target, askingPrice: 100, excludeVehicleId: "0" });
    expect(result.reference.sampleSize).toBe(2);
    expect(result.anomalyWarning.isAnomaly).toBe(false);
  });
});

it("removes EXIF and GPS data while preserving the JPEG scan", () => {
  const soi = Buffer.from([0xff, 0xd8]);
  const scan = Buffer.from([0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0x12, 0xff, 0, 0x34, 0xff, 0xd9]);
  const exif = Buffer.from("Exif\0\0GPS latitude and longitude");
  const app1 = Buffer.from([0xff, 0xe1, 0, exif.length + 2]);
  const clean = stripJpegMetadata(Buffer.concat([soi, app1, exif, scan]));

  expect(clean).toEqual(Buffer.concat([soi, scan]));
  expect(clean.includes("Exif")).toBe(false);
  expect(clean.includes("GPS")).toBe(false);
});
