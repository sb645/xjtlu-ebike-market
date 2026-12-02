import { describe, expect, it } from "vitest";
import { CAMPUS_PICKUP_LANDMARKS, EBIKE_BRAND_MODELS } from "@/lib/constants/xjtlu";
import {
  DEMO_ACCOUNTS,
  HERO_LISTINGS,
  SEED_ACCOUNTS,
  SEED_IMAGE_PATHS,
} from "@/lib/seed/catalog";
import {
  generateSeedDataset,
  median,
  visitorKeyForUser,
  type SeedDataset,
} from "@/lib/seed/generator";
import { createPrng } from "@/lib/seed/prng";

const FIXED_NOW = new Date("2026-12-01T04:00:00.000Z");
const FIXED_SEED = 20260601;
const DAY_MS = 86_400_000;

const dataset = generateSeedDataset({ now: FIXED_NOW, seed: FIXED_SEED });

function indexes(ds: SeedDataset) {
  return {
    vehicleById: new Map(ds.vehicles.map((v) => [v.id, v])),
    factById: new Map(ds.facts.map((f) => [f.vehicleId, f])),
    userById: new Map(ds.users.map((u) => [u.id, u])),
  };
}

describe("prng", () => {
  it("is reproducible for the same seed and differs across seeds", () => {
    const a = createPrng(42);
    const b = createPrng(42);
    const c = createPrng(43);
    const seqA = Array.from({ length: 20 }, () => a.nextFloat());
    const seqB = Array.from({ length: 20 }, () => b.nextFloat());
    const seqC = Array.from({ length: 20 }, () => c.nextFloat());
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it("keeps helper outputs inside their contracts", () => {
    const rng = createPrng(7);
    for (let i = 0; i < 500; i += 1) {
      const n = rng.nextInt(3, 9);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(9);
      expect(Number.isInteger(n)).toBe(true);
    }
    expect(rng.weightedPick(["a", "b", "c"], (x) => (x === "b" ? 1 : 0))).toBe("b");
    const source = [1, 2, 3, 4, 5, 6];
    const shuffled = rng.shuffle(source);
    expect([...shuffled].sort()).toEqual(source);
    expect(source).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rng.clamp(12, 0, 10)).toBe(10);
  });
});

describe("seed catalog", () => {
  it("defines 16 static images and 6 hero listings with 2–3 distinct images each", () => {
    expect(SEED_IMAGE_PATHS).toHaveLength(16);
    expect(SEED_IMAGE_PATHS[0]).toBe("/seed-images/ebike-01.jpg");
    expect(SEED_IMAGE_PATHS[15]).toBe("/seed-images/ebike-16.jpg");
    expect(HERO_LISTINGS).toHaveLength(6);
    for (const hero of HERO_LISTINGS) {
      expect(hero.images.length).toBeGreaterThanOrEqual(2);
      expect(hero.images.length).toBeLessThanOrEqual(3);
      expect(new Set(hero.images).size).toBe(hero.images.length);
      hero.images.forEach((img) => expect(SEED_IMAGE_PATHS).toContain(img));
      expect(CAMPUS_PICKUP_LANDMARKS[hero.campusZone]).toContain(hero.pickupLandmark);
    }
  });

  it("defines 60 accounts: 1 admin, 20 buyer+sellers, 39 buyers (with 2 banned)", () => {
    expect(SEED_ACCOUNTS).toHaveLength(60);
    expect(SEED_ACCOUNTS.filter((a) => a.isAdmin && !a.canBuy && !a.isSeller)).toHaveLength(1);
    expect(SEED_ACCOUNTS.filter((a) => a.canBuy && a.isSeller && !a.isAdmin)).toHaveLength(20);
    expect(SEED_ACCOUNTS.filter((a) => a.canBuy && !a.isSeller && !a.isAdmin)).toHaveLength(39);
    expect(SEED_ACCOUNTS.filter((a) => a.banned)).toHaveLength(2);
    expect(new Set(SEED_ACCOUNTS.map((a) => a.email)).size).toBe(60);
    expect(new Set(SEED_ACCOUNTS.map((a) => a.campusZone)).size).toBe(6);
  });
});

describe("generateSeedDataset — determinism", () => {
  it("produces byte-identical JSON for the same now + seed", () => {
    const again = generateSeedDataset({ now: new Date(FIXED_NOW), seed: FIXED_SEED });
    expect(JSON.stringify(again)).toBe(JSON.stringify(dataset));
  });

  it("changes with a different seed and re-anchors to a different now", () => {
    const otherSeed = generateSeedDataset({ now: FIXED_NOW, seed: FIXED_SEED + 1 });
    expect(JSON.stringify(otherSeed)).not.toBe(JSON.stringify(dataset));

    const later = new Date(FIXED_NOW.getTime() + 30 * DAY_MS);
    const shifted = generateSeedDataset({ now: later, seed: FIXED_SEED });
    const maxCreated = Math.max(...shifted.vehicles.map((v) => v.createdAt.getTime()));
    expect(maxCreated).toBeLessThanOrEqual(later.getTime());
    expect(maxCreated).toBeGreaterThan(FIXED_NOW.getTime());
  });

  it("keeps every historical timestamp within the 6-month window before now", () => {
    const nowMs = FIXED_NOW.getTime();
    const windowStart = nowMs - 181 * DAY_MS;
    for (const v of dataset.vehicles) {
      expect(v.createdAt.getTime()).toBeLessThanOrEqual(nowMs);
      expect(v.createdAt.getTime()).toBeGreaterThanOrEqual(windowStart);
      expect(v.updatedAt.getTime()).toBeGreaterThanOrEqual(v.createdAt.getTime());
    }
    for (const e of dataset.analyticsEvents) {
      expect(e.createdAt.getTime()).toBeLessThanOrEqual(nowMs);
      expect(e.createdAt.getTime()).toBeGreaterThanOrEqual(windowStart);
    }
  });
});

describe("generateSeedDataset — volume", () => {
  it("hits the target magnitudes", () => {
    expect(dataset.users).toHaveLength(60);
    expect(dataset.users.filter((u) => u.status === "BANNED")).toHaveLength(2);
    expect(dataset.vehicles.length).toBeGreaterThanOrEqual(350);
    expect(dataset.vehicles.length).toBeLessThanOrEqual(370);
    const completed = dataset.reservations.filter((r) => r.status === "COMPLETED");
    expect(completed.length).toBeGreaterThanOrEqual(175);
    expect(completed.length).toBeLessThanOrEqual(195);
    const others = dataset.reservations.filter((r) => r.status !== "COMPLETED");
    expect(others.length).toBeGreaterThanOrEqual(60);
    expect(others.length).toBeLessThanOrEqual(90);
    for (const status of ["PENDING", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"] as const) {
      expect(others.some((r) => r.status === status)).toBe(true);
    }
    expect(dataset.analyticsEvents.length).toBeGreaterThanOrEqual(5000);
    expect(dataset.auditLogs.length).toBeGreaterThan(0);
  });

  it("includes all three demo accounts with the right capabilities", () => {
    const byEmail = new Map(dataset.users.map((u) => [u.email, u]));
    const buyer = byEmail.get(DEMO_ACCOUNTS.buyer.email);
    const seller = byEmail.get(DEMO_ACCOUNTS.seller.email);
    const admin = byEmail.get(DEMO_ACCOUNTS.admin.email);
    expect(buyer).toMatchObject({ canBuy: true, isSeller: false, isAdmin: false });
    expect(seller).toMatchObject({ canBuy: true, isSeller: true, isAdmin: false });
    expect(admin).toMatchObject({ canBuy: false, isSeller: false, isAdmin: true });
    expect(dataset.users.every((u) => u.studentVerified)).toBe(true);
  });

  it("uses only catalog brands/models, landmarks and images; heroes have galleries", () => {
    const validModels = new Set(EBIKE_BRAND_MODELS.flatMap((b) => b.models.map((m) => `${b.brand}|${m}`)));
    for (const v of dataset.vehicles) {
      expect(validModels.has(`${v.brand}|${v.model}`)).toBe(true);
      expect(CAMPUS_PICKUP_LANDMARKS[v.campusZone]).toContain(v.pickupLandmark);
      expect(v.images.length).toBeGreaterThanOrEqual(1);
      v.images.forEach((img) => expect(SEED_IMAGE_PATHS).toContain(img));
      expect(v.askingPrice).toBeLessThan(v.originalPrice * 2.5);
      expect(Number.isInteger(v.askingPrice)).toBe(true);
    }
    const heroes = dataset.facts.filter((f) => f.isHero);
    expect(heroes).toHaveLength(6);
    const { vehicleById } = indexes(dataset);
    for (const hero of heroes) {
      const v = vehicleById.get(hero.vehicleId);
      expect(v?.images.length).toBeGreaterThanOrEqual(2);
      expect(v?.status).toBe("AVAILABLE");
      expect(v?.moderationStatus).toBe("APPROVED");
    }
  });
});

describe("generateSeedDataset — business invariants", () => {
  const { vehicleById, userById } = indexes(dataset);

  it("never lets a seller buy their own vehicle", () => {
    for (const r of dataset.reservations) {
      const v = vehicleById.get(r.vehicleId);
      expect(v).toBeDefined();
      expect(r.buyerId).not.toBe(v?.sellerId);
      const buyer = userById.get(r.buyerId);
      expect(buyer?.canBuy).toBe(true);
      expect(buyer?.isAdmin).toBe(false);
    }
  });

  it("keeps at most one ACCEPTED reservation per vehicle, mirrored by RESERVED status", () => {
    const acceptedPerVehicle = new Map<string, number>();
    for (const r of dataset.reservations.filter((x) => x.status === "ACCEPTED")) {
      acceptedPerVehicle.set(r.vehicleId, (acceptedPerVehicle.get(r.vehicleId) ?? 0) + 1);
      expect(r.acceptedAt).not.toBeNull();
      expect(r.expiresAt.getTime()).toBeGreaterThan(FIXED_NOW.getTime());
    }
    for (const [vehicleId, count] of acceptedPerVehicle) {
      expect(count).toBe(1);
      expect(vehicleById.get(vehicleId)?.status).toBe("RESERVED");
    }
    for (const v of dataset.vehicles.filter((x) => x.status === "RESERVED")) {
      expect(acceptedPerVehicle.get(v.id)).toBe(1);
    }
  });

  it("marks every vehicle with a COMPLETED reservation as SOLD (and vice versa)", () => {
    const completed = dataset.reservations.filter((r) => r.status === "COMPLETED");
    const soldIds = new Set(completed.map((r) => r.vehicleId));
    expect(soldIds.size).toBe(completed.length);
    for (const id of soldIds) expect(vehicleById.get(id)?.status).toBe("SOLD");
    for (const v of dataset.vehicles.filter((x) => x.status === "SOLD")) {
      expect(soldIds.has(v.id)).toBe(true);
    }
  });

  it("keeps reservation timelines and agreed prices realistic", () => {
    for (const r of dataset.reservations) {
      const v = vehicleById.get(r.vehicleId);
      if (!v) throw new Error("missing vehicle");
      expect(r.createdAt.getTime()).toBeGreaterThan(v.createdAt.getTime());
      expect(r.expiresAt.getTime() - (r.acceptedAt ?? r.createdAt).getTime()).toBe(48 * 3_600_000);
      if (r.acceptedAt) expect(r.acceptedAt.getTime()).toBeGreaterThanOrEqual(r.createdAt.getTime());
      if (r.status === "COMPLETED") {
        expect(r.agreedPrice).not.toBeNull();
        const ratio = (r.agreedPrice as number) / v.askingPrice;
        expect(ratio).toBeGreaterThanOrEqual(0.91);
        expect(ratio).toBeLessThanOrEqual(0.97);
        expect(r.completedAt?.getTime()).toBeLessThanOrEqual(r.expiresAt.getTime());
        expect(r.completedAt?.getTime()).toBeGreaterThan(r.acceptedAt?.getTime() ?? 0);
        expect(r.completedAt?.getTime()).toBeLessThanOrEqual(FIXED_NOW.getTime());
      } else {
        expect(r.agreedPrice).toBeNull();
        expect(r.completedAt).toBeNull();
      }
      if (r.status === "PENDING") {
        expect(r.expiresAt.getTime()).toBeGreaterThan(FIXED_NOW.getTime());
        expect(["AVAILABLE"]).toContain(v.status);
      }
      if (r.status === "EXPIRED") expect(r.expiresAt.getTime()).toBeLessThan(FIXED_NOW.getTime());
    }
  });

  it("never records a seller viewing / favoriting their own listing", () => {
    for (const e of dataset.analyticsEvents) {
      if (!e.userId || !e.vehicleId) continue;
      expect(e.userId).not.toBe(vehicleById.get(e.vehicleId)?.sellerId);
      expect(e.visitorKey).toBe(visitorKeyForUser(e.userId));
    }
    for (const f of dataset.favorites) {
      expect(f.userId).not.toBe(vehicleById.get(f.vehicleId)?.sellerId);
    }
  });

  it("deduplicates events per (type, vehicle, visitor) and mirrors favorites", () => {
    const keys = dataset.analyticsEvents.map((e) => `${e.eventType}|${e.vehicleId}|${e.visitorKey}`);
    expect(new Set(keys).size).toBe(keys.length);
    const types = new Set(dataset.analyticsEvents.map((e) => e.eventType));
    for (const t of ["VIEW_LISTING", "FAVORITE", "CREATE_RESERVATION", "COMPLETE_DEAL"] as const) {
      expect(types.has(t)).toBe(true);
    }
    const favoriteEvents = dataset.analyticsEvents.filter((e) => e.eventType === "FAVORITE");
    expect(dataset.favorites).toHaveLength(favoriteEvents.length);
    const favKeys = new Set(dataset.favorites.map((f) => `${f.userId}|${f.vehicleId}`));
    expect(favKeys.size).toBe(dataset.favorites.length);
    for (const e of favoriteEvents) expect(favKeys.has(`${e.userId}|${e.vehicleId}`)).toBe(true);

    const reservationEvents = dataset.analyticsEvents.filter((e) => e.eventType === "CREATE_RESERVATION");
    expect(reservationEvents).toHaveLength(dataset.reservations.length);
    const completeEvents = dataset.analyticsEvents.filter((e) => e.eventType === "COMPLETE_DEAL");
    expect(completeEvents).toHaveLength(dataset.reservations.filter((r) => r.status === "COMPLETED").length);
  });

  it("has every reservation buyer view the listing before reserving (funnel consistency)", () => {
    const firstView = new Map<string, number>();
    for (const e of dataset.analyticsEvents) {
      if (e.eventType !== "VIEW_LISTING" || !e.userId) continue;
      const key = `${e.userId}|${e.vehicleId}`;
      firstView.set(key, Math.min(firstView.get(key) ?? Infinity, e.createdAt.getTime()));
    }
    for (const r of dataset.reservations) {
      const viewedAt = firstView.get(`${r.buyerId}|${r.vehicleId}`);
      expect(viewedAt).toBeDefined();
      expect(viewedAt as number).toBeLessThan(r.createdAt.getTime());
    }
  });

  it("flags at least 12 anomalous prices as PENDING_REVIEW with a Chinese reason", () => {
    const { factById } = indexes(dataset);
    const pending = dataset.vehicles.filter((v) => v.moderationStatus === "PENDING_REVIEW");
    expect(pending.length).toBeGreaterThanOrEqual(12);
    for (const v of pending) {
      const ratio = factById.get(v.id)?.priceRatio ?? 1;
      expect(ratio < 0.45 || ratio > 1.8).toBe(true);
      expect(v.anomalyReason).toMatch(/参考价/);
      expect(v.status).toBe("AVAILABLE");
    }
    const flaggedAudits = dataset.auditLogs.filter((a) => a.action === "VEHICLE_PRICE_ANOMALY_FLAGGED");
    expect(flaggedAudits.length).toBeGreaterThanOrEqual(pending.length);
  });

  it("references only existing users / vehicles across all relations", () => {
    for (const v of dataset.vehicles) {
      const seller = userById.get(v.sellerId);
      expect(seller?.isSeller).toBe(true);
      expect(v.createdAt.getTime()).toBeGreaterThanOrEqual(seller?.createdAt.getTime() ?? Infinity);
    }
    for (const r of dataset.reservations) {
      const buyer = userById.get(r.buyerId);
      expect(buyer).toBeDefined();
      expect(r.createdAt.getTime()).toBeGreaterThanOrEqual(buyer?.createdAt.getTime() ?? Infinity);
    }
    for (const f of dataset.favorites) {
      const user = userById.get(f.userId);
      expect(user).toBeDefined();
      expect(vehicleById.has(f.vehicleId)).toBe(true);
      expect(f.createdAt.getTime()).toBeGreaterThanOrEqual(user?.createdAt.getTime() ?? Infinity);
    }
    for (const e of dataset.analyticsEvents) {
      if (!e.userId) continue;
      const user = userById.get(e.userId);
      expect(user).toBeDefined();
      expect(e.createdAt.getTime()).toBeGreaterThanOrEqual(user?.createdAt.getTime() ?? Infinity);
    }
    for (const a of dataset.auditLogs) {
      if (a.actorId) expect(userById.has(a.actorId)).toBe(true);
    }
    const ids = [
      ...dataset.users,
      ...dataset.vehicles,
      ...dataset.reservations,
      ...dataset.favorites,
      ...dataset.analyticsEvents,
      ...dataset.auditLogs,
    ].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("generateSeedDataset — causal patterns", () => {
  const seeds = [FIXED_SEED, 1, 42, 777, 123456];

  it.each(seeds)("GREEN_PLATE deals retain more value than NO_PLATE (seed %i)", (seed) => {
    const ds = seed === FIXED_SEED ? dataset : generateSeedDataset({ now: FIXED_NOW, seed });
    const { vehicleById } = indexes(ds);
    const retention = (license: "GREEN_PLATE" | "NO_PLATE"): number[] =>
      ds.reservations
        .filter((r) => r.status === "COMPLETED")
        .map((r) => ({ r, v: vehicleById.get(r.vehicleId) }))
        .filter(({ v }) => v?.licenseType === license)
        .map(({ r, v }) => (r.agreedPrice as number) / (v?.originalPrice ?? 1));
    const green = retention("GREEN_PLATE");
    const none = retention("NO_PLATE");
    expect(green.length).toBeGreaterThanOrEqual(5);
    expect(none.length).toBeGreaterThanOrEqual(5);
    // "Significantly higher": at least +5 percentage points of median retention.
    expect(median(green) - median(none)).toBeGreaterThan(0.05);
  });

  it.each(seeds)("better-value listings sell faster than overpriced ones (seed %i)", (seed) => {
    const ds = seed === FIXED_SEED ? dataset : generateSeedDataset({ now: FIXED_NOW, seed });
    const sold = ds.facts
      .filter((f) => f.daysToSell !== null)
      .sort((a, b) => a.priceRatio - b.priceRatio);
    const third = Math.floor(sold.length / 3);
    const low = median(sold.slice(0, third).map((f) => f.daysToSell as number));
    const high = median(sold.slice(-third).map((f) => f.daysToSell as number));
    expect(low).toBeLessThan(high);
  });

  it("gives better-value listings more exposure and favorites", () => {
    const listed = dataset.facts
      .filter((f) => !f.isAnomaly && !f.isHero)
      .sort((a, b) => a.priceRatio - b.priceRatio);
    const third = Math.floor(listed.length / 3);
    const cheap = listed.slice(0, third);
    const pricey = listed.slice(-third);
    expect(median(cheap.map((f) => f.viewCount))).toBeGreaterThan(median(pricey.map((f) => f.viewCount)));
    const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
    expect(sum(cheap.map((f) => f.favoriteCount))).toBeGreaterThan(sum(pricey.map((f) => f.favoriteCount)));
  });

  it("leaves overpriced listings unsold more often than good-value ones", () => {
    const { vehicleById } = indexes(dataset);
    const regular = dataset.facts.filter((f) => !f.isAnomaly && !f.isHero);
    const soldRate = (rows: typeof regular) =>
      rows.filter((f) => vehicleById.get(f.vehicleId)?.status === "SOLD").length / rows.length;
    const cheap = regular.filter((f) => f.priceRatio <= 0.95);
    const pricey = regular.filter((f) => f.priceRatio >= 1.05);
    expect(cheap.length).toBeGreaterThan(5);
    expect(pricey.length).toBeGreaterThan(5);
    expect(soldRate(cheap)).toBeGreaterThan(soldRate(pricey));
  });
});
