import type {
  AccountStatus,
  ActiveRole,
  CampusZone,
  ModerationStatus,
  VehicleStatus,
} from "@prisma/client";
import type { FunnelStepDto } from "@/types/analytics";

export interface SellerDashboardVehicleRowDto {
  id: string;
  title: string;
  brand: string;
  model: string;
  askingPrice: number;
  originalPrice: number;
  agreedPrice: number | null;
  peerMedianPrice: number | null;
  priceDiffPercent: number | null;
  status: VehicleStatus;
  moderationStatus: ModerationStatus;
  viewCount: number;
  favoriteCount: number;
  reservationCount: number;
  viewToReservationRate: number | null;
  daysListed: number;
  daysToSell: number | null;
  createdAt: string;
}

export interface SellerDailyActivityPointDto {
  date: string;
  views: number;
  reservations: number;
}

export interface SellerDashboardDto {
  generatedAt: string;
  kpis: {
    totalListings: number;
    activeListings: number;
    reservedListings: number;
    soldListings: number;
    facilitatedGmv: number;
    totalViews: number;
    totalFavorites: number;
    totalReservations: number;
    viewToReservationRate: number | null;
    sellerMedianDaysToSell: number | null;
    platformMedianDaysToSell: number | null;
  };
  priceComparison: Array<{
    vehicleId: string;
    label: string;
    askingPrice: number;
    peerMedianPrice: number | null;
    diffPercent: number | null;
    status: VehicleStatus;
  }>;
  funnel: FunnelStepDto[];
  dailyActivity: SellerDailyActivityPointDto[];
  vehicles: SellerDashboardVehicleRowDto[];
}

export interface AdminVehicleRowDto {
  id: string;
  title: string;
  brand: string;
  model: string;
  askingPrice: number;
  originalPrice: number;
  campusZone: CampusZone;
  status: VehicleStatus;
  moderationStatus: ModerationStatus;
  anomalyReason: string | null;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  createdAt: string;
}

export interface AdminUserRowDto {
  id: string;
  name: string;
  email: string;
  studentVerified: boolean;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  campusZone: CampusZone;
  status: AccountStatus;
  vehicleCount: number;
  reservationCount: number;
  createdAt: string;
}

export interface AdminAuditLogRowDto {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: ActiveRole | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminPaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
