import type {
  BatteryType,
  CampusZone,
  LicenseType,
  ModerationStatus,
  ReservationStatus,
  VehicleStatus,
} from "@prisma/client";
import type { PriceReferenceDto, VehicleCardDto } from "@/types/market";

export interface UploadedImageDto {
  id: string;
  url: string;
  mimeType: "image/jpeg";
  sizeBytes: number;
}

export interface PricingSuggestionDto {
  reference: PriceReferenceDto;
  suggestedMinPrice: number | null;
  suggestedMaxPrice: number | null;
  medianSoldDays: number | null;
  soldSampleSize: number;
  anomalyWarning: {
    isAnomaly: boolean;
    direction: "LOW" | "HIGH" | null;
    reason: string | null;
  };
}

export interface SellerVehicleItemDto {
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
  coverImage: string;
  status: VehicleStatus;
  moderationStatus: ModerationStatus;
  anomalyReason: string | null;
  createdAt: string;
  updatedAt: string;
  viewCount: number;
  favoriteCount: number;
  pendingReservationCount: number;
  hasAcceptedReservation: boolean;
}

export interface ReservationContactDto {
  wechat: string | null;
  phone: string | null;
}

export interface ReservationItemDto {
  id: string;
  vehicleId: string;
  status: ReservationStatus;
  rawStatus: ReservationStatus;
  scheduledAt: string;
  pickupLandmark: string;
  buyerNote: string;
  agreedPrice: number | null;
  expiresAt: string;
  acceptedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  vehicle: {
    id: string;
    title: string;
    brand: string;
    model: string;
    askingPrice: number;
    coverImage: string;
    campusZone: CampusZone;
    pickupLandmark: string;
    status: VehicleStatus;
  };
  counterparty: {
    id: string;
    name: string;
    studentVerified: boolean;
    campusZone: CampusZone;
    unlockedContact: ReservationContactDto | null;
  };
}

export interface BuyerWorkspaceDto {
  reservations: ReservationItemDto[];
  favorites: VehicleCardDto[];
}

export interface SellerWorkspaceDto {
  vehicles: SellerVehicleItemDto[];
  reservations: ReservationItemDto[];
  summary: {
    availableCount: number;
    reservedCount: number;
    soldCount: number;
    pendingReviewCount: number;
    pendingReservationCount: number;
  };
}

export interface FavoriteToggleResultDto {
  vehicleId: string;
  isFavorited: boolean;
  favoriteCount: number;
}
