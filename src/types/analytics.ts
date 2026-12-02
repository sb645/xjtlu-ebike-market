import type { BatteryType, CampusZone, LicenseType } from "@prisma/client";

export type AnalyticsRange = "7d" | "30d" | "90d" | "180d";

export interface KpiDeltaDto {
  current: number;
  previous: number | null;
  absoluteDelta: number | null;
  percentDelta: number | null;
  smallBase: boolean;
}

export interface TrendPointDto {
  date: string;
  listings: number;
  completedDeals: number;
  facilitatedGmv: number;
}

export interface AgeRetentionPointDto {
  vehicleId: string;
  brand: string;
  model: string;
  ageMonths: number;
  retentionRate: number;
  originalPrice: number;
  agreedPrice: number;
  licenseType: LicenseType;
  batteryType: BatteryType;
}

export interface AgeRetentionScatterDto {
  points: AgeRetentionPointDto[];
  trendLine: Array<[number, number]>;
  slopePerMonth: number | null;
  sampleSize: number;
}

export interface BrandBoxplotItemDto {
  brand: string;
  sampleSize: number;
  insufficient: boolean;
  stats: [number, number, number, number, number] | null;
  medianPrice: number | null;
  avgPrice: number | null;
  outliers: number[];
}

export interface CampusSupplyDemandItemDto {
  campusZone: CampusZone;
  label: string;
  activeSupply: number;
  reservationDemand: number;
  favoriteDemand: number;
  totalDemand: number;
  completedDeals: number;
}

export interface FunnelStepDto {
  key: "VIEW" | "FAVORITE" | "RESERVATION" | "COMPLETED";
  label: string;
  count: number;
  conversionFromPrev: number | null;
  conversionFromTop: number | null;
}

export interface InsightCardDto {
  id: string;
  tone: "brand" | "accent" | "warning";
  title: string;
  summary: string;
  sampleSize: number;
  metricHighlight: string;
}

export interface PendingAnomalyItemDto {
  id: string;
  title: string;
  brand: string;
  model: string;
  askingPrice: number;
  originalPrice: number;
  campusZone: CampusZone;
  sellerName: string;
  anomalyReason: string | null;
  createdAt: string;
}

export interface PublicMarketInsightsDto {
  generatedAt: string;
  headline: {
    activeListings: number;
    completedDeals: number;
    medianDealPrice: number | null;
    medianDaysToSell: number | null;
  };
  brandBoxplots: BrandBoxplotItemDto[];
  campusSupplyDemand: CampusSupplyDemandItemDto[];
  licenseRetention: Array<{
    licenseType: LicenseType;
    label: string;
    sampleSize: number;
    insufficient: boolean;
    medianRetention: number | null;
    medianPrice: number | null;
  }>;
  batteryRetention: Array<{
    batteryType: BatteryType;
    label: string;
    sampleSize: number;
    insufficient: boolean;
    medianRetention: number | null;
    medianPrice: number | null;
  }>;
}

export interface AdminDashboardDto {
  range: AnalyticsRange;
  generatedAt: string;
  kpis: {
    activeListings: KpiDeltaDto;
    completedDeals: KpiDeltaDto;
    facilitatedGmv: KpiDeltaDto;
    medianDaysToSell: {
      value: number | null;
      sampleSize: number;
    };
    sellThrough30dRate: {
      rate: number | null;
      soldWithin30d: number;
      cohortSize: number;
    };
    activeUsers: {
      totalBuyers: number;
      totalSellers: number;
      newUsersInRange: number;
    };
  };
  trend: TrendPointDto[];
  ageRetention: AgeRetentionScatterDto;
  brandBoxplots: BrandBoxplotItemDto[];
  campusSupplyDemand: CampusSupplyDemandItemDto[];
  funnel: FunnelStepDto[];
  insights: InsightCardDto[];
  pendingAnomalies: PendingAnomalyItemDto[];
}
