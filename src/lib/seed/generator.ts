import type {
  AccountStatus,
  ActiveRole,
  AnalyticsEventType,
  BatteryType,
  CampusZone,
  LicenseType,
  ModerationStatus,
  ReservationStatus,
  VehicleStatus,
} from "@prisma/client";
import {
  ACCESSORY_OPTIONS,
  BATTERY_TYPE_LABELS,
  CAMPUS_OF_ZONE,
  CAMPUS_PICKUP_LANDMARKS,
  CAMPUS_ZONE_FULL_LABELS,
  CAMPUS_ZONE_LABELS,
  CAMPUS_ZONES_BY_CAMPUS,
  LICENSE_TYPE_LABELS,
  PRICING_ANOMALY_HIGH_RATIO,
  PRICING_ANOMALY_LOW_RATIO,
  isXjtluEmail,
} from "@/lib/constants/xjtlu";
import { formatPrice } from "@/lib/utils";
import {
  BRAND_POPULARITY,
  HERO_LISTINGS,
  MODEL_SPECS,
  SEED_ACCOUNTS,
  SEED_IMAGE_GROUPS,
  findModelSpec,
  type ModelSpec,
  type SeedAccountProfile,
} from "./catalog";
import { clamp, createPrng } from "./prng";

/* -------------------------------------------------------------------------- */
/*                                  Constants                                 */
/* -------------------------------------------------------------------------- */

export const DEFAULT_SEED = 20260601;
/**
 * Fallback clock anchor used ONLY when the caller omits `now`.
 * The generator never reads the system clock; `prisma/seed.ts` injects the
 * real current time so charts stay "fresh" whenever the demo is reset.
 */
export const DEFAULT_SEED_ANCHOR = new Date("2026-12-01T04:00:00.000Z");
export const SEED_WINDOW_DAYS = 180;

export const SEED_TARGETS = {
  vehicles: 360,
  completedDeals: 185,
  anomalies: 12,
  rejectedListings: 6,
  acceptedReservations: 14,
  pendingReservations: 18,
  rejectedReservations: 15,
  cancelledReservations: 14,
  expiredReservations: 14,
  withdrawnListings: 7,
} as const;

/** Multiplicative used-price premiums applied on top of age depreciation. */
export const LICENSE_PRICE_FACTOR: Record<LicenseType, number> = {
  GREEN_PLATE: 1.135,
  TEMP_WHITE_PLATE: 1.04,
  NO_PLATE: 1,
};
export const BATTERY_PRICE_FACTOR: Record<BatteryType, number> = {
  LITHIUM: 1.1,
  LEAD_ACID: 1,
};

export const SEED_AUDIT_ACTIONS = {
  priceAnomalyFlagged: "VEHICLE_PRICE_ANOMALY_FLAGGED",
  adminVehicleRejected: "ADMIN_VEHICLE_REJECTED",
  reservationAccepted: "RESERVATION_ACCEPTED",
  reservationCompleted: "RESERVATION_COMPLETED",
  adminUserBanned: "ADMIN_USER_BANNED",
  adminUserUnbanned: "ADMIN_USER_UNBANNED",
  adminCsvExport: "ADMIN_CSV_EXPORT",
} as const;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const SHANGHAI_OFFSET_MS = 8 * HOUR_MS;
const ACCEPT_WINDOW_HOURS = 48;

/** Supply seasonality (month index 0–11, Asia/Shanghai): graduation & term-end peaks. */
const SUPPLY_SEASONALITY = [1.25, 0.6, 0.8, 0.9, 1.4, 2.0, 1.2, 0.9, 1.0, 0.9, 0.9, 1.15];
/** Demand seasonality: back-to-school (Sep) and spring-term start (Feb/Mar) peaks. */
const DEMAND_SEASONALITY = [0.8, 1.3, 1.4, 1.0, 0.8, 0.7, 0.6, 1.2, 1.8, 1.3, 1.0, 0.9];
const MAX_DEMAND = Math.max(...DEMAND_SEASONALITY);

/* -------------------------------------------------------------------------- */
/*                                Output types                                */
/* -------------------------------------------------------------------------- */

export interface SeedUser {
  id: string;
  email: string;
  name: string;
  studentVerified: boolean;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  contactWechat: string | null;
  contactPhone: string | null;
  campusZone: CampusZone;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeedVehicle {
  id: string;
  sellerId: string;
  title: string;
  brand: string;
  model: string;
  originalPrice: number;
  askingPrice: number;
  purchaseYear: number;
  ageMonths: number;
  batteryType: BatteryType;
  batteryHealth: number;
  rangeKm: number;
  licenseType: LicenseType;
  accessories: string[];
  campusZone: CampusZone;
  pickupLandmark: string;
  description: string;
  images: string[];
  status: VehicleStatus;
  moderationStatus: ModerationStatus;
  anomalyReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface SeedReservation {
  id: string;
  vehicleId: string;
  buyerId: string;
  status: ReservationStatus;
  scheduledAt: Date;
  pickupLandmark: string;
  buyerNote: string;
  agreedPrice: number | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeedFavorite {
  id: string;
  userId: string;
  vehicleId: string;
  createdAt: Date;
}

export interface SeedAnalyticsEvent {
  id: string;
  eventType: AnalyticsEventType;
  vehicleId: string | null;
  userId: string | null;
  visitorKey: string;
  createdAt: Date;
}

export type SeedJsonValue = string | number | boolean | null;

export interface SeedAuditLog {
  id: string;
  actorId: string | null;
  actorRole: ActiveRole | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, SeedJsonValue> | null;
  createdAt: Date;
}

/** Simulation ground truth per vehicle (not persisted; used by tests & reports). */
export interface SeedVehicleFact {
  vehicleId: string;
  /** Fair market reference price the simulation priced against. */
  referencePrice: number;
  /** askingPrice / referencePrice. */
  priceRatio: number;
  isHero: boolean;
  isAnomaly: boolean;
  soldAt: Date | null;
  daysToSell: number | null;
  viewCount: number;
  favoriteCount: number;
}

export interface SeedDataset {
  seed: number;
  now: Date;
  users: SeedUser[];
  vehicles: SeedVehicle[];
  reservations: SeedReservation[];
  favorites: SeedFavorite[];
  analyticsEvents: SeedAnalyticsEvent[];
  auditLogs: SeedAuditLog[];
  facts: SeedVehicleFact[];
}

export interface GenerateSeedOptions {
  /** Time anchor; every timestamp is derived relative to it. */
  now?: Date;
  /** PRNG seed (32-bit). Same `now` + `seed` ⇒ byte-identical dataset. */
  seed?: number;
}

/* -------------------------------------------------------------------------- */
/*                               Pure helpers                                 */
/* -------------------------------------------------------------------------- */

const round10 = (value: number): number => Math.round(value / 10) * 10;

function shanghaiMonth(timeMs: number): number {
  return new Date(timeMs + SHANGHAI_OFFSET_MS).getUTCMonth();
}

function shanghaiYear(timeMs: number): number {
  return new Date(timeMs + SHANGHAI_OFFSET_MS).getUTCFullYear();
}

export function visitorKeyForUser(userId: string): string {
  return `user:${userId}`;
}

export interface FairPriceInput {
  originalPrice: number;
  ageMonths: number;
  licenseType: LicenseType;
  batteryType: BatteryType;
  batteryHealth: number;
}

/**
 * Deterministic "fair" second-hand price used by the simulation:
 * exponential age depreciation × plate premium × battery premium × health.
 */
export function estimateFairPrice(input: FairPriceInput): number {
  const ageRetention = 0.8 * Math.exp(-input.ageMonths / 40);
  const healthFactor = 0.88 + (0.12 * (clamp(input.batteryHealth, 50, 100) - 60)) / 40;
  const raw =
    input.originalPrice *
    ageRetention *
    LICENSE_PRICE_FACTOR[input.licenseType] *
    BATTERY_PRICE_FACTOR[input.batteryType] *
    healthFactor;
  return round10(clamp(raw, input.originalPrice * 0.18, input.originalPrice * 0.95));
}

/** Median of a numeric list (NaN for an empty list). */
export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
    : (sorted[mid] as number);
}

/* -------------------------------------------------------------------------- */
/*                              Text generation                               */
/* -------------------------------------------------------------------------- */

const DESCRIPTION_OPENERS = [
  "毕业离校转让，",
  "换车出闲置，",
  "交换学期出国，",
  "自用代步车，",
  "宿舍搬迁出车，",
  "实习搬离苏州，",
];
const DESCRIPTION_CONDITIONS = [
  "车况良好无事故，刹车与灯光均正常。",
  "日常通勤为主，外观有少量使用划痕。",
  "一直停放在有顶车棚，电池保养得当。",
  "上学期刚做过保养，轮胎与刹车片状态不错。",
  "仪表盘与喇叭正常，减震无异响。",
];
const DESCRIPTION_CLOSERS = [
  "可在约定地标当面验车试骑。",
  "支持按西浦交割清单逐项核对。",
  "诚心要可小刀，非诚勿扰。",
  "工作日晚上和周末均可看车。",
  "价格已按车况实在定价。",
];
const BUYER_NOTES = [
  "同学你好，想周末下午看车试骑，方便吗？",
  "请问电池最近一次更换是什么时候？可以当面验车吗？",
  "对这辆车很感兴趣，课后可以约在地标见面。",
  "想确认一下牌照过户流程，没问题的话直接成交。",
  "开学通勤需要，明天中午可以来看车吗？",
  "价格合适的话今晚就能来提车，麻烦确认一下时间。",
];

function zoneShortLabel(zone: CampusZone): string {
  return CAMPUS_ZONE_LABELS[zone];
}

/* -------------------------------------------------------------------------- */
/*                                 Generator                                  */
/* -------------------------------------------------------------------------- */

interface VehicleDraft {
  vehicle: SeedVehicle;
  referencePrice: number;
  priceRatio: number;
  isHero: boolean;
  isAnomaly: boolean;
  isRejected: boolean;
  rejectionIndex: number | null;
  /** Days the simulation needs to sell this vehicle (lognormal around price-driven median). */
  daysToSellCandidate: number;
  soldAt: Date | null;
  daysToSell: number | null;
}

interface ReservationSpec {
  draft: VehicleDraft;
  buyerId: string;
  status: ReservationStatus;
  createdAt: Date;
  acceptedAt: Date | null;
  completedAt: Date | null;
  expiresAt: Date;
  scheduledAt: Date;
  updatedAt: Date;
  agreedPrice: number | null;
}

/**
 * Build the full deterministic, causally-consistent demo dataset.
 *
 * Pure function: no `Math.random()`, no clock reads. All timestamps are
 * relative to `options.now` and all randomness flows from `options.seed`.
 */
export function generateSeedDataset(options: GenerateSeedOptions = {}): SeedDataset {
  const seed = options.seed ?? DEFAULT_SEED;
  const nowMs = (options.now ?? DEFAULT_SEED_ANCHOR).getTime();
  if (!Number.isFinite(nowMs)) throw new Error("generateSeedDataset: invalid `now`");
  const now = new Date(nowMs);
  const rng = createPrng(seed);

  const at = (ms: number): Date => new Date(Math.round(ms / 1000) * 1000);

  /* ------------------------------- Users ------------------------------- */
  const users: SeedUser[] = SEED_ACCOUNTS.map((profile) => {
    const createdAt = at(
      nowMs - profile.registeredDaysAgo * DAY_MS + rng.nextInt(8, 22) * HOUR_MS,
    );
    return {
      id: profile.id,
      email: profile.email,
      name: profile.name,
      studentVerified: isXjtluEmail(profile.email),
      canBuy: profile.canBuy,
      isSeller: profile.isSeller,
      isAdmin: profile.isAdmin,
      contactWechat: profile.contactWechat,
      contactPhone: profile.contactPhone,
      campusZone: profile.campusZone,
      status: profile.banned ? "BANNED" : "ACTIVE",
      createdAt,
      updatedAt: createdAt,
    };
  });
  const profileById = new Map<string, SeedAccountProfile>(SEED_ACCOUNTS.map((p) => [p.id, p]));
  const userCreatedMs = new Map<string, number>(users.map((u) => [u.id, u.createdAt.getTime()]));
  const sellers = SEED_ACCOUNTS.filter((p) => p.isSeller && !p.banned);
  const buyerCandidates = SEED_ACCOUNTS.filter((p) => p.canBuy && !p.isAdmin && !p.banned);
  const admin = SEED_ACCOUNTS.find((p) => p.isAdmin);
  const demoBuyer = SEED_ACCOUNTS.find((p) => p.demo === "buyer");
  const demoSeller = SEED_ACCOUNTS.find((p) => p.demo === "seller");
  if (!admin || !demoBuyer || !demoSeller) throw new Error("Seed catalog is missing demo accounts");

  /* ------------------------------ Vehicles ----------------------------- */
  const drafts: VehicleDraft[] = [];
  let vehicleSeq = 0;
  const nextVehicleId = (): string => {
    vehicleSeq += 1;
    return `seed_vehicle_${String(vehicleSeq).padStart(3, "0")}`;
  };

  const dayOffsets = Array.from({ length: SEED_WINDOW_DAYS }, (_, d) => d);
  const sampleListingDaysAgo = (minDays: number, maxDays: number): number =>
    rng.weightedPick(
      dayOffsets.filter((d) => d >= minDays && d <= maxDays),
      (d) => SUPPLY_SEASONALITY[shanghaiMonth(nowMs - d * DAY_MS)] ?? 1,
    );

  const pickAccessories = (): string[] =>
    ACCESSORY_OPTIONS.filter((item) =>
      rng.chance(
        item === "原装充电器" ? 0.88 : item === "备用钥匙" ? 0.55 : item === "3C 认证头盔" ? 0.45 : 0.3,
      ),
    );

  const pickImages = (spec: ModelSpec, count: number): string[] => {
    const pool = SEED_IMAGE_GROUPS[spec.style].images;
    return rng.shuffle(pool).slice(0, count);
  };

  const buildTitle = (
    spec: ModelSpec,
    license: LicenseType,
    battery: BatteryType,
    health: number,
    ageMonths: number,
    rangeKm: number,
    zone: CampusZone,
  ): string => {
    const templates = [
      `${spec.brand} ${spec.model}｜${LICENSE_TYPE_LABELS[license]}｜${BATTERY_TYPE_LABELS[battery]} ${health}%`,
      `${spec.brand} ${spec.model} 二手转让｜车龄 ${ageMonths} 个月｜${zoneShortLabel(zone)}自提`,
      `毕业出 ${spec.brand} ${spec.model}｜${LICENSE_TYPE_LABELS[license]}｜可小刀`,
      `${spec.brand} ${spec.model} 通勤代步｜续航约 ${rangeKm}km`,
    ];
    return rng.pick(templates);
  };

  const buildDescription = (zone: CampusZone, landmark: string): string =>
    `${rng.pick(DESCRIPTION_OPENERS)}${rng.pick(DESCRIPTION_CONDITIONS)}交割地点：${CAMPUS_ZONE_FULL_LABELS[zone]} · ${landmark}，${rng.pick(DESCRIPTION_CLOSERS)}`;

  const purchaseYearFor = (createdAtMs: number, ageMonths: number): number =>
    shanghaiYear(createdAtMs - Math.round(ageMonths * 30.44) * DAY_MS);

  const daysToSellFor = (priceRatio: number, createdAtMs: number): number => {
    // Causal core: the further above fair price, the slower the sale.
    const base = 4.5 * Math.exp(5 * (priceRatio - 0.85));
    const demand = DEMAND_SEASONALITY[shanghaiMonth(createdAtMs)] ?? 1;
    const noisy = (base / Math.sqrt(demand)) * Math.exp(rng.normalish(0, 0.3));
    return Math.round(clamp(noisy, 1, 120));
  };

  // 1) Hero listings — fixed specs, always AVAILABLE showcase cars.
  for (const hero of HERO_LISTINGS) {
    const spec = findModelSpec(hero.brand, hero.model);
    const createdAtMs = nowMs - hero.listedDaysAgo * DAY_MS - rng.nextInt(2, 10) * HOUR_MS;
    const originalPrice = spec.msrp;
    const referencePrice = estimateFairPrice({
      originalPrice,
      ageMonths: hero.ageMonths,
      licenseType: hero.licenseType,
      batteryType: hero.batteryType,
      batteryHealth: hero.batteryHealth,
    });
    const askingPrice = round10(referencePrice * hero.priceRatio);
    const rangeFactor = hero.batteryType === "LITHIUM" ? 1 : 0.7;
    const createdAt = at(createdAtMs);
    drafts.push({
      vehicle: {
        id: nextVehicleId(),
        sellerId: hero.sellerId,
        title: hero.title,
        brand: hero.brand,
        model: hero.model,
        originalPrice,
        askingPrice,
        purchaseYear: purchaseYearFor(createdAtMs, hero.ageMonths),
        ageMonths: hero.ageMonths,
        batteryType: hero.batteryType,
        batteryHealth: hero.batteryHealth,
        rangeKm: Math.round((spec.nominalRangeKm * rangeFactor * hero.batteryHealth) / 100),
        licenseType: hero.licenseType,
        accessories: [...hero.accessories],
        campusZone: hero.campusZone,
        pickupLandmark: hero.pickupLandmark,
        description: hero.description,
        images: [...hero.images],
        status: "AVAILABLE",
        moderationStatus: "APPROVED",
        anomalyReason: null,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      },
      referencePrice,
      priceRatio: askingPrice / referencePrice,
      isHero: true,
      isAnomaly: false,
      isRejected: false,
      rejectionIndex: null,
      daysToSellCandidate: Number.POSITIVE_INFINITY,
      soldAt: null,
      daysToSell: null,
    });
  }

  // 2) Regular + anomaly + historically rejected listings.
  const anomalyRatios = [0.32, 0.36, 0.39, 0.41, 0.42, 0.43, 1.88, 1.95, 2.02, 2.12, 2.2, 2.34];
  const rejectedRatios = [0.28, 0.31, 0.34, 2.05, 2.18, 0.36];
  const regularCount =
    SEED_TARGETS.vehicles - HERO_LISTINGS.length - anomalyRatios.length - rejectedRatios.length;
  type Kind =
    | { type: "regular" }
    | { type: "anomaly"; ratio: number }
    | { type: "rejected"; ratio: number; rejectionIndex: number };
  const kinds: Kind[] = [
    ...Array.from({ length: regularCount }, (): Kind => ({ type: "regular" })),
    ...anomalyRatios.map((ratio): Kind => ({ type: "anomaly", ratio })),
    ...rejectedRatios.map((ratio, rejectionIndex): Kind => ({ type: "rejected", ratio, rejectionIndex })),
  ];

  for (const kind of kinds) {
    const sellerProfile = rng.weightedPick(sellers, (s) => (s.demo === "seller" ? 2.4 : 1));
    const spec = rng.weightedPick(MODEL_SPECS, (s) => BRAND_POPULARITY[s.brand] ?? 1);
    const daysAgo =
      kind.type === "anomaly"
        ? rng.nextInt(1, 18)
        : kind.type === "rejected"
          ? rng.nextInt(30, 120)
          : sampleListingDaysAgo(0, SEED_WINDOW_DAYS - 1);
    const createdAtMs = nowMs - daysAgo * DAY_MS - rng.nextInt(1, 20) * HOUR_MS - rng.nextInt(0, 59) * MINUTE_MS;
    const ageMonths = Math.round(clamp(rng.normalish(15, 9), 2, 42));
    const licenseRoll = rng.nextFloat();
    // Newer cars are far more likely to be compliant & registered (正式绿牌);
    // older pre-standard cars skew towards 无牌照.
    const greenProbability = ageMonths <= 12 ? 0.68 : ageMonths <= 24 ? 0.45 : 0.18;
    const licenseType: LicenseType =
      licenseRoll < greenProbability
        ? "GREEN_PLATE"
        : licenseRoll < greenProbability + 0.18
          ? "TEMP_WHITE_PLATE"
          : "NO_PLATE";
    const lithiumProbability =
      (spec.style === "SMART_SCOOTER" ? 0.9 : 0.55) + (licenseType === "GREEN_PLATE" ? 0.1 : 0);
    const batteryType: BatteryType = rng.chance(lithiumProbability) ? "LITHIUM" : "LEAD_ACID";
    const batteryHealth = Math.round(
      batteryType === "LITHIUM"
        ? clamp(rng.normalish(97 - ageMonths * 0.55, 3.5), 58, 99)
        : clamp(rng.normalish(95 - ageMonths * 0.9, 4.5), 50, 97),
    );
    const rangeFactor = batteryType === "LITHIUM" ? 1 : 0.7;
    const rangeKm = Math.round((spec.nominalRangeKm * rangeFactor * batteryHealth) / 100);
    const originalPrice = round10(spec.msrp * rng.nextRange(0.95, 1.05)) - 1;
    const referencePrice = estimateFairPrice({
      originalPrice,
      ageMonths,
      licenseType,
      batteryType,
      batteryHealth,
    });
    const priceRatioTarget =
      kind.type === "anomaly" || kind.type === "rejected"
        ? kind.ratio
        : clamp(rng.normalish(1.0, 0.1), 0.78, 1.32);
    const askingPrice = Math.max(100, round10(referencePrice * priceRatioTarget));
    const priceRatio = askingPrice / referencePrice;
    const sellerCampus = CAMPUS_OF_ZONE[sellerProfile.campusZone];
    const campusZone: CampusZone =
      sellerCampus === "TAICANG"
        ? "TAICANG"
        : rng.chance(0.7)
          ? sellerProfile.campusZone
          : rng.pick(CAMPUS_ZONES_BY_CAMPUS.SUZHOU);
    const pickupLandmark = rng.pick(CAMPUS_PICKUP_LANDMARKS[campusZone]);
    const createdAt = at(createdAtMs);

    let anomalyReason: string | null = null;
    if (kind.type !== "regular") {
      const pct = Math.round(priceRatio * 100);
      anomalyReason =
        priceRatio < PRICING_ANOMALY_LOW_RATIO
          ? `挂牌价 ${formatPrice(askingPrice)} 仅为同类参考价 ${formatPrice(referencePrice)} 的 ${pct}%（低于 ${PRICING_ANOMALY_LOW_RATIO * 100}% 阈值），疑似虚假低价引流或车辆来源存疑，已自动进入待核查队列。`
          : `挂牌价 ${formatPrice(askingPrice)} 达到同类参考价 ${formatPrice(referencePrice)} 的 ${pct}%（高于 ${PRICING_ANOMALY_HIGH_RATIO * 100}% 阈值），疑似误填价格或恶意抬价，已自动进入待核查队列。`;
    }

    drafts.push({
      vehicle: {
        id: nextVehicleId(),
        sellerId: sellerProfile.id,
        title: buildTitle(spec, licenseType, batteryType, batteryHealth, ageMonths, rangeKm, campusZone),
        brand: spec.brand,
        model: spec.model,
        originalPrice,
        askingPrice,
        purchaseYear: purchaseYearFor(createdAtMs, ageMonths),
        ageMonths,
        batteryType,
        batteryHealth,
        rangeKm,
        licenseType,
        accessories: pickAccessories(),
        campusZone,
        pickupLandmark,
        description: buildDescription(campusZone, pickupLandmark),
        images: pickImages(spec, rng.chance(0.25) ? 3 : rng.chance(0.45) ? 2 : 1),
        status: kind.type === "rejected" ? "OFF_SHELF" : "AVAILABLE",
        moderationStatus:
          kind.type === "anomaly" ? "PENDING_REVIEW" : kind.type === "rejected" ? "REJECTED" : "APPROVED",
        anomalyReason,
        createdAt,
        updatedAt: createdAt,
        deletedAt: null,
      },
      referencePrice,
      priceRatio,
      isHero: false,
      isAnomaly: kind.type === "anomaly",
      isRejected: kind.type === "rejected",
      rejectionIndex: kind.type === "rejected" ? kind.rejectionIndex : null,
      daysToSellCandidate: kind.type === "regular" ? daysToSellFor(priceRatio, createdAtMs) : Number.POSITIVE_INFINITY,
      soldAt: null,
      daysToSell: null,
    });
  }

  const listedDays = (d: VehicleDraft): number => (nowMs - d.vehicle.createdAt.getTime()) / DAY_MS;
  const regularDrafts = drafts.filter((d) => !d.isHero && !d.isAnomaly && !d.isRejected);

  // 3) Pre-reserve one demo ACCEPTED vehicle for (demo buyer ↔ demo seller).
  const demoAcceptedDraft =
    [...regularDrafts]
      .filter((d) => d.vehicle.sellerId === demoSeller.id && listedDays(d) >= 3)
      .sort((a, b) => b.vehicle.createdAt.getTime() - a.vehicle.createdAt.getTime())[0] ?? null;

  // 4) Completed deals: the most price-competitive eligible listings sell first.
  const saleCandidates = regularDrafts
    .filter((d) => d !== demoAcceptedDraft && listedDays(d) >= d.daysToSellCandidate + 1)
    .map((d) => ({ d, score: d.priceRatio + rng.normalish(0, 0.05) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, SEED_TARGETS.completedDeals)
    .map((x) => x.d);
  for (const d of saleCandidates) {
    const soldAtMs = Math.min(
      d.vehicle.createdAt.getTime() + d.daysToSellCandidate * DAY_MS + rng.nextInt(0, 10) * HOUR_MS,
      nowMs - 3 * HOUR_MS,
    );
    d.soldAt = at(soldAtMs);
    d.daysToSell = Math.round(((soldAtMs - d.vehicle.createdAt.getTime()) / DAY_MS) * 10) / 10;
  }
  const soldSet = new Set(saleCandidates);

  const eligibleBuyersFor = (
    sellerId: string,
    exclude: readonly string[] = [],
    atMs?: number,
  ): SeedAccountProfile[] => {
    const base = buyerCandidates.filter((b) => b.id !== sellerId && !exclude.includes(b.id));
    if (atMs === undefined) return base;
    const existing = base.filter((b) => (userCreatedMs.get(b.id) ?? 0) <= atMs);
    return existing.length > 0 ? existing : base;
  };
  const buyerWeight = (b: SeedAccountProfile): number =>
    b.demo === "buyer" ? 2.2 : b.isSeller ? 0.45 : 1;

  const agreedPriceFor = (askingPrice: number): number => {
    const discount = rng.nextRange(0.03, 0.09);
    const lo = Math.ceil(askingPrice * 0.91);
    const hi = Math.floor(askingPrice * 0.97);
    return clamp(round10(askingPrice * (1 - discount)), lo, hi);
  };

  const reservationSpecs: ReservationSpec[] = [];

  for (const d of saleCandidates) {
    const soldAtMs = (d.soldAt as Date).getTime();
    const windowMs = soldAtMs - d.vehicle.createdAt.getTime();
    const leadMs = Math.max(2 * HOUR_MS, Math.min(rng.nextInt(14, 44) * HOUR_MS, windowMs * 0.7));
    const createdAtMs = soldAtMs - leadMs;
    const acceptedAtMs = createdAtMs + leadMs * rng.nextRange(0.15, 0.4);
    const scheduledAtMs = acceptedAtMs + (soldAtMs - acceptedAtMs) * rng.nextRange(0.6, 0.9);
    const buyer = rng.weightedPick(
      eligibleBuyersFor(d.vehicle.sellerId, [], d.vehicle.createdAt.getTime()),
      buyerWeight,
    );
    reservationSpecs.push({
      draft: d,
      buyerId: buyer.id,
      status: "COMPLETED",
      createdAt: at(createdAtMs),
      acceptedAt: at(acceptedAtMs),
      completedAt: d.soldAt,
      expiresAt: at(acceptedAtMs + ACCEPT_WINDOW_HOURS * HOUR_MS),
      scheduledAt: at(scheduledAtMs),
      updatedAt: d.soldAt as Date,
      agreedPrice: agreedPriceFor(d.vehicle.askingPrice),
    });
    d.vehicle.status = "SOLD";
    d.vehicle.updatedAt = d.soldAt as Date;
  }

  // Competing PENDING requests that were auto-rejected when the winner was accepted.
  const completedSpecs = [...reservationSpecs];
  const rejectedHosts = rng
    .shuffle(completedSpecs.filter((s) => (s.acceptedAt as Date).getTime() - s.draft.vehicle.createdAt.getTime() > 12 * HOUR_MS))
    .slice(0, SEED_TARGETS.rejectedReservations);
  for (const host of rejectedHosts) {
    const acceptedAtMs = (host.acceptedAt as Date).getTime();
    const startMs = host.draft.vehicle.createdAt.getTime() + HOUR_MS;
    const createdAtMs = rng.nextRange(startMs, acceptedAtMs - HOUR_MS);
    const buyer = rng.weightedPick(
      eligibleBuyersFor(host.draft.vehicle.sellerId, [host.buyerId], host.draft.vehicle.createdAt.getTime()),
      buyerWeight,
    );
    reservationSpecs.push({
      draft: host.draft,
      buyerId: buyer.id,
      status: "REJECTED",
      createdAt: at(createdAtMs),
      acceptedAt: null,
      completedAt: null,
      expiresAt: at(createdAtMs + ACCEPT_WINDOW_HOURS * HOUR_MS),
      scheduledAt: at(createdAtMs + rng.nextInt(20, 48) * HOUR_MS),
      updatedAt: host.acceptedAt as Date,
      agreedPrice: null,
    });
  }

  // 5) Active reservations on unsold, approved listings.
  const usedForReservations = new Set<VehicleDraft>();
  const unsoldPool = (): VehicleDraft[] =>
    regularDrafts.filter((d) => !soldSet.has(d) && !usedForReservations.has(d) && listedDays(d) >= 3);

  const acceptedDrafts: Array<{ draft: VehicleDraft; buyerId: string }> = [];
  if (demoAcceptedDraft) {
    acceptedDrafts.push({ draft: demoAcceptedDraft, buyerId: demoBuyer.id });
    usedForReservations.add(demoAcceptedDraft);
  }
  const extraAccepted = unsoldPool()
    .filter((d) => listedDays(d) <= 60)
    .sort((a, b) => a.priceRatio - b.priceRatio)
    .slice(0, SEED_TARGETS.acceptedReservations - acceptedDrafts.length);
  for (const d of extraAccepted) {
    usedForReservations.add(d);
    acceptedDrafts.push({
      draft: d,
      buyerId: rng.weightedPick(
        eligibleBuyersFor(d.vehicle.sellerId, [demoBuyer.id], d.vehicle.createdAt.getTime()),
        buyerWeight,
      ).id,
    });
  }
  for (const { draft, buyerId } of acceptedDrafts) {
    const acceptedAtMs = nowMs - rng.nextInt(2, 40) * HOUR_MS;
    const createdAtMs = Math.max(
      draft.vehicle.createdAt.getTime() + HOUR_MS,
      acceptedAtMs - rng.nextInt(3, 30) * HOUR_MS,
    );
    reservationSpecs.push({
      draft,
      buyerId,
      status: "ACCEPTED",
      createdAt: at(createdAtMs),
      acceptedAt: at(acceptedAtMs),
      completedAt: null,
      expiresAt: at(acceptedAtMs + ACCEPT_WINDOW_HOURS * HOUR_MS),
      scheduledAt: at(Math.max(nowMs + 2 * HOUR_MS, acceptedAtMs + rng.nextInt(24, 48) * HOUR_MS)),
      updatedAt: at(acceptedAtMs),
      agreedPrice: null,
    });
    draft.vehicle.status = "RESERVED";
    draft.vehicle.updatedAt = at(acceptedAtMs);
  }

  // PENDING: hero showcase requests + organic pending requests on available regular listings.
  const heroDraft = (key: string): VehicleDraft => {
    const index = HERO_LISTINGS.findIndex((h) => h.key === key);
    const draft = drafts[index];
    if (index < 0 || !draft) throw new Error(`Unknown hero ${key}`);
    return draft;
  };
  const pendingPlan: Array<{ draft: VehicleDraft; buyerId: string }> = [
    { draft: heroDraft("hero-yadea-m6"), buyerId: demoBuyer.id },
    { draft: heroDraft("hero-yadea-m6"), buyerId: "seed_user_buyer_03" },
    { draft: heroDraft("hero-ninebot-f90m"), buyerId: "seed_user_buyer_02" },
    { draft: heroDraft("hero-niu-mqi2"), buyerId: "seed_user_buyer_04" },
    { draft: heroDraft("hero-luyuan-inno5"), buyerId: "seed_user_seller_03" },
  ];
  const extraPendingPool = unsoldPool()
    .filter((d) => listedDays(d) <= 45)
    .sort((a, b) => a.priceRatio - b.priceRatio)
    .slice(0, SEED_TARGETS.pendingReservations - pendingPlan.length);
  for (const d of extraPendingPool) {
    usedForReservations.add(d);
    pendingPlan.push({
      draft: d,
      buyerId: rng.weightedPick(
        eligibleBuyersFor(d.vehicle.sellerId, [demoBuyer.id], d.vehicle.createdAt.getTime()),
        buyerWeight,
      ).id,
    });
  }
  for (const { draft, buyerId } of pendingPlan) {
    const createdAtMs = Math.max(
      draft.vehicle.createdAt.getTime() + HOUR_MS,
      nowMs - rng.nextInt(1, 40) * HOUR_MS,
    );
    reservationSpecs.push({
      draft,
      buyerId,
      status: "PENDING",
      createdAt: at(createdAtMs),
      acceptedAt: null,
      completedAt: null,
      expiresAt: at(createdAtMs + ACCEPT_WINDOW_HOURS * HOUR_MS),
      scheduledAt: at(Math.max(nowMs + 6 * HOUR_MS, createdAtMs + rng.nextInt(24, 60) * HOUR_MS)),
      updatedAt: at(createdAtMs),
      agreedPrice: null,
    });
  }

  // CANCELLED and EXPIRED: historical requests on listings that are still AVAILABLE.
  const historicalPool = rng
    .shuffle(unsoldPool().filter((d) => listedDays(d) >= 10))
    .slice(0, SEED_TARGETS.cancelledReservations + SEED_TARGETS.expiredReservations);
  historicalPool.forEach((draft, i) => {
    const status: ReservationStatus = i < SEED_TARGETS.cancelledReservations ? "CANCELLED" : "EXPIRED";
    const startMs = draft.vehicle.createdAt.getTime() + 6 * HOUR_MS;
    const latestMs = nowMs - 5 * DAY_MS;
    const createdAtMs = rng.nextRange(startMs, Math.max(startMs + HOUR_MS, latestMs));
    const wasAccepted = status === "EXPIRED" || rng.chance(0.4);
    const acceptedAtMs = wasAccepted ? createdAtMs + rng.nextInt(2, 20) * HOUR_MS : null;
    const expiresAtMs = (acceptedAtMs ?? createdAtMs) + ACCEPT_WINDOW_HOURS * HOUR_MS;
    const updatedAtMs =
      status === "EXPIRED" ? expiresAtMs : (acceptedAtMs ?? createdAtMs) + rng.nextInt(1, 30) * HOUR_MS;
    const buyer = rng.weightedPick(
      eligibleBuyersFor(draft.vehicle.sellerId, [], draft.vehicle.createdAt.getTime()),
      buyerWeight,
    );
    usedForReservations.add(draft);
    reservationSpecs.push({
      draft,
      buyerId: buyer.id,
      status,
      createdAt: at(createdAtMs),
      acceptedAt: acceptedAtMs === null ? null : at(acceptedAtMs),
      completedAt: null,
      expiresAt: at(expiresAtMs),
      scheduledAt: at((acceptedAtMs ?? createdAtMs) + rng.nextInt(20, 44) * HOUR_MS),
      updatedAt: at(Math.min(updatedAtMs, nowMs - HOUR_MS)),
      agreedPrice: null,
    });
  });

  // A few stale, overpriced listings the sellers withdrew themselves (last 2 soft-deleted).
  const withdrawn = unsoldPool()
    .filter((d) => listedDays(d) >= 35)
    .sort((a, b) => b.priceRatio - a.priceRatio)
    .slice(0, SEED_TARGETS.withdrawnListings);
  withdrawn.forEach((d, i) => {
    const offMs = d.vehicle.createdAt.getTime() + rng.nextInt(20, 34) * DAY_MS;
    d.vehicle.status = "OFF_SHELF";
    d.vehicle.updatedAt = at(Math.min(offMs, nowMs - DAY_MS));
    if (i >= withdrawn.length - 2) d.vehicle.deletedAt = d.vehicle.updatedAt;
  });

  /* ---------------------------- Reservations --------------------------- */
  reservationSpecs.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const reservations: SeedReservation[] = reservationSpecs.map((spec, i) => ({
    id: `seed_reservation_${String(i + 1).padStart(3, "0")}`,
    vehicleId: spec.draft.vehicle.id,
    buyerId: spec.buyerId,
    status: spec.status,
    scheduledAt: spec.scheduledAt,
    pickupLandmark: spec.draft.vehicle.pickupLandmark,
    buyerNote: rng.pick(BUYER_NOTES),
    agreedPrice: spec.agreedPrice,
    expiresAt: spec.expiresAt,
    acceptedAt: spec.acceptedAt,
    completedAt: spec.completedAt,
    createdAt: spec.createdAt,
    updatedAt: spec.updatedAt,
  }));

  /* ------------------------ Analytics & favorites ---------------------- */
  type RawEvent = Omit<SeedAnalyticsEvent, "id">;
  const rawEvents: RawEvent[] = [];
  const eventKeys = new Set<string>();
  const favoriteRows: Array<Omit<SeedFavorite, "id">> = [];
  const viewCounts = new Map<string, number>();
  const favoriteCounts = new Map<string, number>();

  const pushEvent = (event: RawEvent): boolean => {
    const key = `${event.eventType}|${event.vehicleId}|${event.visitorKey}`;
    if (eventKeys.has(key)) return false;
    eventKeys.add(key);
    rawEvents.push(event);
    if (event.eventType === "VIEW_LISTING" && event.vehicleId) {
      viewCounts.set(event.vehicleId, (viewCounts.get(event.vehicleId) ?? 0) + 1);
    }
    return true;
  };
  const addFavorite = (vehicleId: string, userId: string, createdAt: Date): void => {
    if (pushEvent({ eventType: "FAVORITE", vehicleId, userId, visitorKey: visitorKeyForUser(userId), createdAt })) {
      favoriteRows.push({ userId, vehicleId, createdAt });
      favoriteCounts.set(vehicleId, (favoriteCounts.get(vehicleId) ?? 0) + 1);
    }
  };

  const draftById = new Map(drafts.map((d) => [d.vehicle.id, d]));
  const attractiveness = (d: VehicleDraft): number =>
    Math.exp(-4 * (d.priceRatio - 1)) * (d.isHero ? 1.6 : 1);
  const activeEndMs = (d: VehicleDraft): number =>
    d.soldAt
      ? d.soldAt.getTime()
      : d.vehicle.status === "OFF_SHELF"
        ? d.vehicle.updatedAt.getTime()
        : nowMs - MINUTE_MS;

  // 5a) Reservation funnel: every requester viewed (and often favorited) first.
  const seenUsers = new Map<string, Set<string>>(); // vehicleId -> userIds that viewed
  const markSeen = (vehicleId: string, userId: string): void => {
    const set = seenUsers.get(vehicleId) ?? new Set<string>();
    set.add(userId);
    seenUsers.set(vehicleId, set);
  };
  for (const r of reservations) {
    const d = draftById.get(r.vehicleId) as VehicleDraft;
    const listedMs = d.vehicle.createdAt.getTime();
    const resMs = r.createdAt.getTime();
    const viewMs = clamp(resMs - rng.nextInt(1, 36) * HOUR_MS, listedMs + 5 * MINUTE_MS, resMs - 5 * MINUTE_MS);
    if (!seenUsers.get(r.vehicleId)?.has(r.buyerId)) {
      pushEvent({
        eventType: "VIEW_LISTING",
        vehicleId: r.vehicleId,
        userId: r.buyerId,
        visitorKey: visitorKeyForUser(r.buyerId),
        createdAt: at(viewMs),
      });
      markSeen(r.vehicleId, r.buyerId);
      if (rng.chance(0.55)) {
        addFavorite(r.vehicleId, r.buyerId, at(viewMs + (resMs - viewMs) * rng.nextRange(0.2, 0.8)));
      }
    }
    pushEvent({
      eventType: "CREATE_RESERVATION",
      vehicleId: r.vehicleId,
      userId: r.buyerId,
      visitorKey: visitorKeyForUser(r.buyerId),
      createdAt: r.createdAt,
    });
    if (r.status === "COMPLETED" && r.completedAt) {
      pushEvent({
        eventType: "COMPLETE_DEAL",
        vehicleId: r.vehicleId,
        userId: r.buyerId,
        visitorKey: visitorKeyForUser(r.buyerId),
        createdAt: r.completedAt,
      });
    }
  }

  // 5b) Organic, price-driven exposure (anomaly & rejected listings were hidden from the hall).
  const anonymousPoolSize = 2400;
  for (const d of drafts) {
    if (d.isAnomaly || d.isRejected) continue;
    const startMs = d.vehicle.createdAt.getTime() + 5 * MINUTE_MS;
    const endMs = Math.max(startMs + 30 * MINUTE_MS, activeEndMs(d));
    const activeDays = (endMs - startMs) / DAY_MS;
    const exposure = 0.4 + 0.6 * Math.min(1, activeDays / 21);
    const expected = 18 * attractiveness(d) * exposure;
    const target = Math.max(2, Math.round(expected * Math.exp(rng.normalish(0, 0.2))));
    const favoriteProbability = clamp(0.16 * attractiveness(d), 0.03, 0.6);
    const loggedPool = eligibleBuyersFor(d.vehicle.sellerId);

    let attempts = 0;
    let created = 0;
    while (created < target && attempts < target * 4) {
      attempts += 1;
      // Early-skewed timestamp with demand-season acceptance sampling.
      let tMs = startMs;
      for (let tries = 0; tries < 6; tries += 1) {
        tMs = startMs + (endMs - startMs) * Math.pow(rng.nextFloat(), 1.5);
        const demand = DEMAND_SEASONALITY[shanghaiMonth(tMs)] ?? 1;
        if (rng.nextFloat() < demand / MAX_DEMAND) break;
      }
      const viewedAt = at(Math.min(tMs, nowMs - MINUTE_MS));

      const seen = seenUsers.get(d.vehicle.id) ?? new Set<string>();
      const unseen = loggedPool.filter(
        (u) => !seen.has(u.id) && (userCreatedMs.get(u.id) ?? 0) <= viewedAt.getTime(),
      );
      if (unseen.length > 0 && rng.chance(0.4)) {
        const user = rng.weightedPick(unseen, buyerWeight);
        pushEvent({
          eventType: "VIEW_LISTING",
          vehicleId: d.vehicle.id,
          userId: user.id,
          visitorKey: visitorKeyForUser(user.id),
          createdAt: viewedAt,
        });
        markSeen(d.vehicle.id, user.id);
        created += 1;
        if (rng.chance(favoriteProbability)) {
          const favMs = Math.min(viewedAt.getTime() + rng.nextInt(1, 240) * MINUTE_MS, endMs, nowMs - MINUTE_MS);
          addFavorite(d.vehicle.id, user.id, at(favMs));
        }
      } else {
        const anon = `anon:${rng.nextInt(1, anonymousPoolSize).toString(36).padStart(3, "0")}`;
        if (
          pushEvent({
            eventType: "VIEW_LISTING",
            vehicleId: d.vehicle.id,
            userId: null,
            visitorKey: anon,
            createdAt: viewedAt,
          })
        ) {
          created += 1;
        }
      }
    }
  }

  rawEvents.sort(
    (a, b) =>
      a.createdAt.getTime() - b.createdAt.getTime() ||
      a.eventType.localeCompare(b.eventType) ||
      a.visitorKey.localeCompare(b.visitorKey) ||
      (a.vehicleId ?? "").localeCompare(b.vehicleId ?? ""),
  );
  const analyticsEvents: SeedAnalyticsEvent[] = rawEvents.map((e, i) => ({
    id: `seed_event_${String(i + 1).padStart(5, "0")}`,
    ...e,
  }));

  favoriteRows.sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.vehicleId.localeCompare(b.vehicleId),
  );
  const favorites: SeedFavorite[] = favoriteRows.map((f, i) => ({
    id: `seed_favorite_${String(i + 1).padStart(4, "0")}`,
    ...f,
  }));

  /* ----------------------------- Audit logs ---------------------------- */
  type RawAudit = Omit<SeedAuditLog, "id">;
  const rawAudits: RawAudit[] = [];

  const rejectionReasons = [
    "挂牌价远低于同类参考价且无法提供购车凭证，判定为疑似来源不明车辆，已驳回下架。",
    "电池实拍与车架号不一致且售价严重低于市场价，存在拼装翻新风险，审核驳回。",
    "非本校师生本人车辆代卖且价格异常偏低，不符合校内实名交易规则，已驳回。",
    "标价大幅偏离同类成交参考区间且详情含站外诱导信息，已驳回处理。",
    "报价明显高于新车官网零售价且未补充合理配置说明，退回修改并下架。",
    "实拍图与车型信息不符且标价过低疑似引流钓鱼帖，审核未通过。",
  ];

  for (const d of drafts.filter((x) => x.isAnomaly || x.isRejected)) {
    rawAudits.push({
      actorId: null,
      actorRole: null,
      action: SEED_AUDIT_ACTIONS.priceAnomalyFlagged,
      targetType: "Vehicle",
      targetId: d.vehicle.id,
      metadata: {
        askingPrice: d.vehicle.askingPrice,
        referencePrice: d.referencePrice,
        ratio: Math.round(d.priceRatio * 1000) / 1000,
        rule: `ratio < ${PRICING_ANOMALY_LOW_RATIO} || ratio > ${PRICING_ANOMALY_HIGH_RATIO}`,
      },
      createdAt: at(d.vehicle.createdAt.getTime() + 1000),
    });
    if (d.isRejected) {
      const rejectedAt = at(d.vehicle.createdAt.getTime() + rng.nextInt(3, 20) * HOUR_MS);
      d.vehicle.updatedAt = rejectedAt;
      rawAudits.push({
        actorId: admin.id,
        actorRole: "ADMIN",
        action: SEED_AUDIT_ACTIONS.adminVehicleRejected,
        targetType: "Vehicle",
        targetId: d.vehicle.id,
        metadata: {
          reason: rejectionReasons[(d.rejectionIndex ?? 0) % rejectionReasons.length] as string,
          sellerId: d.vehicle.sellerId,
        },
        createdAt: rejectedAt,
      });
    }
  }

  for (const r of reservations) {
    const vehicle = (draftById.get(r.vehicleId) as VehicleDraft).vehicle;
    if (r.acceptedAt) {
      rawAudits.push({
        actorId: vehicle.sellerId,
        actorRole: "SELLER",
        action: SEED_AUDIT_ACTIONS.reservationAccepted,
        targetType: "Reservation",
        targetId: r.id,
        metadata: { vehicleId: vehicle.id, buyerId: r.buyerId },
        createdAt: r.acceptedAt,
      });
    }
    if (r.status === "COMPLETED" && r.completedAt) {
      rawAudits.push({
        actorId: r.buyerId,
        actorRole: "BUYER",
        action: SEED_AUDIT_ACTIONS.reservationCompleted,
        targetType: "Reservation",
        targetId: r.id,
        metadata: { vehicleId: vehicle.id, agreedPrice: r.agreedPrice, askingPrice: vehicle.askingPrice },
        createdAt: r.completedAt,
      });
    }
  }

  // Temporary ban + appeal for spam, showing account moderation in the audit trail.
  const bannedUser = users.find((u) => u.id === "seed_user_buyer_07");
  if (bannedUser) {
    const bannedAtMs = nowMs - rng.nextInt(40, 60) * DAY_MS;
    const unbannedAtMs = bannedAtMs + rng.nextInt(2, 5) * DAY_MS;
    rawAudits.push(
      {
        actorId: admin.id,
        actorRole: "ADMIN",
        action: SEED_AUDIT_ACTIONS.adminUserBanned,
        targetType: "User",
        targetId: bannedUser.id,
        metadata: { reason: "短时间内向多位卖家发送重复的站外引流留言。" },
        createdAt: at(bannedAtMs),
      },
      {
        actorId: admin.id,
        actorRole: "ADMIN",
        action: SEED_AUDIT_ACTIONS.adminUserUnbanned,
        targetType: "User",
        targetId: bannedUser.id,
        metadata: { reason: "用户提交书面说明并承诺遵守平台规范，解除封禁。" },
        createdAt: at(unbannedAtMs),
      },
    );
    bannedUser.updatedAt = at(unbannedAtMs);
  }

  const banReasons: Record<string, string> = {
    seed_user_buyer_38: "高频发送虚假砍价与站外微信引流链接，经核实予以封禁。",
    seed_user_buyer_39: "多次爽约校内看车并恶意举报他人正常在售车辆。",
  };
  for (const account of users.filter((u) => u.status === "BANNED")) {
    const bannedAtMs = nowMs - rng.nextInt(12, 35) * DAY_MS;
    rawAudits.push({
      actorId: admin.id,
      actorRole: "ADMIN",
      action: SEED_AUDIT_ACTIONS.adminUserBanned,
      targetType: "User",
      targetId: account.id,
      metadata: {
        reason: banReasons[account.id] ?? "违反校内二手交易行为规范，账号已封禁。",
      },
      createdAt: at(bannedAtMs),
    });
    account.updatedAt = at(bannedAtMs);
  }

  for (const [dataset, daysAgo] of [
    ["orders", 78],
    ["vehicles", 54],
    ["orders", 31],
    ["vehicles", 19],
    ["reservations", 9],
    ["vehicles", 2],
  ] as const) {
    rawAudits.push({
      actorId: admin.id,
      actorRole: "ADMIN",
      action: SEED_AUDIT_ACTIONS.adminCsvExport,
      targetType: "Export",
      targetId: null,
      metadata: { dataset, format: "csv", encoding: "utf-8-bom" },
      createdAt: at(nowMs - daysAgo * DAY_MS - rng.nextInt(1, 8) * HOUR_MS),
    });
  }

  rawAudits.sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.action.localeCompare(b.action),
  );
  const auditLogs: SeedAuditLog[] = rawAudits.map((a, i) => ({
    id: `seed_audit_${String(i + 1).padStart(4, "0")}`,
    ...a,
  }));

  /* ------------------------------- Facts ------------------------------- */
  const facts: SeedVehicleFact[] = drafts.map((d) => ({
    vehicleId: d.vehicle.id,
    referencePrice: d.referencePrice,
    priceRatio: Math.round(d.priceRatio * 10000) / 10000,
    isHero: d.isHero,
    isAnomaly: d.isAnomaly,
    soldAt: d.soldAt,
    daysToSell: d.daysToSell,
    viewCount: viewCounts.get(d.vehicle.id) ?? 0,
    favoriteCount: favoriteCounts.get(d.vehicle.id) ?? 0,
  }));

  // Sanity: catalog consistency (unknown seller ids would break FK writes).
  for (const d of drafts) {
    if (!profileById.get(d.vehicle.sellerId)?.isSeller) {
      throw new Error(`Seed vehicle ${d.vehicle.id} has a non-seller owner`);
    }
  }

  return {
    seed,
    now,
    users,
    vehicles: drafts.map((d) => d.vehicle),
    reservations,
    favorites,
    analyticsEvents,
    auditLogs,
    facts,
  };
}
