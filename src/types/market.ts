import type {
  ActiveRole,
  BatteryType,
  CampusZone,
  LicenseType,
  ModerationStatus,
  ReservationStatus,
  VehicleStatus,
} from "@prisma/client";
import type { CampusKey } from "@/lib/constants/xjtlu";

export type MarketSortOption =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "range_desc";

export interface MarketFilterInput {
  q?: string;
  brand?: string;
  campus?: CampusKey;
  campusZone?: CampusZone;
  licenseType?: LicenseType;
  batteryType?: BatteryType;
  minPrice?: number;
  maxPrice?: number;
  includeReserved?: boolean;
  sort?: MarketSortOption;
  page?: number;
  pageSize?: number;
}

export type PriceTier =
  | "BRAND_AGE"
  | "BRAND_ONLY"
  | "AGE_BAND"
  | "INSUFFICIENT";

export type PriceCompetitiveness =
  | "GREAT_DEAL"
  | "FAIR"
  | "ABOVE_MARKET"
  | "INSUFFICIENT";

export interface PriceReferenceDto {
  sampleSize: number;
  tier: PriceTier;
  medianPrice: number | null;
  q1Price: number | null;
  q3Price: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  diffPercent: number | null;
  label: PriceCompetitiveness;
  peerPrices: number[];
}

export interface VehicleCardDto {
  id: string;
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
  campusZone: CampusZone;
  pickupLandmark: string;
  coverImage: string;
  imageCount: number;
  status: VehicleStatus;
  moderationStatus: ModerationStatus;
  createdAt: string;
  sellerName: string;
  sellerVerified: boolean;
  favoriteCount: number;
  viewCount: number;
  isFavorited: boolean;
  priceReference: PriceReferenceDto;
}

export interface MarketListResult {
  items: VehicleCardDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  appliedFilters: {
    q?: string;
    brand?: string;
    campus?: CampusKey;
    campusZone?: CampusZone;
    licenseType?: LicenseType;
    batteryType?: BatteryType;
    minPrice?: number;
    maxPrice?: number;
    includeReserved: boolean;
    sort: MarketSortOption;
    page: number;
    pageSize: number;
  };
  availableBrands: string[];
}

export interface VehicleDetailDto {
  id: string;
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
  createdAt: string;
  favoriteCount: number;
  viewCount: number;
  seller: {
    id: string;
    name: string;
    studentVerified: boolean;
    campusZone: CampusZone;
    listedCount: number;
    soldCount: number;
  };
  priceReference: PriceReferenceDto;
  viewer: {
    authenticated: boolean;
    activeRole: ActiveRole | null;
    isOwner: boolean;
    isFavorited: boolean;
    canSwitchToBuyer: boolean;
    reservation: {
      id: string;
      status: ReservationStatus;
      scheduledAt: string;
      pickupLandmark: string;
      buyerNote: string;
      expiresAt: string;
      agreedPrice: number | null;
    } | null;
    unlockedContact: {
      wechat: string | null;
      phone: string | null;
    } | null;
  };
}
