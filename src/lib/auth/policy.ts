import type { AccountStatus, ActiveRole } from "@prisma/client";
import { forbidden, unauthorized } from "@/lib/api/errors";

export interface AuthActor {
  userId: string;
  activeRole: ActiveRole;
  canBuy: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  status: AccountStatus;
}

export type PolicyAction =
  | "vehicle:create"
  | "vehicle:update"
  | "vehicle:delete"
  | "vehicle:seller_list"
  | "image:upload"
  | "favorite:toggle"
  | "reservation:create"
  | "reservation:accept"
  | "reservation:reject"
  | "reservation:confirm_complete"
  | "reservation:cancel"
  | "reservation:read"
  | "analytics:seller_read"
  | "seller:enable"
  | "role:switch"
  | "admin:dashboard_read"
  | "admin:moderate_vehicle"
  | "admin:manage_user"
  | "admin:export_csv"
  | "admin:audit_read";

export interface PolicyResource {
  sellerId?: string;
  buyerId?: string;
  targetRole?: ActiveRole;
}

/** Check whether the actor's activeRole matches a currently enabled capability in DB. */
function hasActiveRoleCapability(actor: AuthActor): boolean {
  switch (actor.activeRole) {
    case "BUYER":
      return actor.canBuy;
    case "SELLER":
      return actor.isSeller;
    case "ADMIN":
      return actor.isAdmin;
    default:
      return false;
  }
}

/**
 * Centralized RBAC & ABAC policy matrix.
 * Enforces hard `activeRole` separation, live DB capability checks, ownership,
 * and self-purchase prevention in one place.
 */
export function can(
  actor: AuthActor | null | undefined,
  action: PolicyAction,
  resource?: PolicyResource,
): boolean {
  if (!actor || actor.status !== "ACTIVE") {
    return false;
  }
  if (!hasActiveRoleCapability(actor)) {
    return false;
  }

  switch (action) {
    case "seller:enable":
      return actor.canBuy && !actor.isAdmin;

    case "role:switch": {
      if (!resource?.targetRole) return false;
      if (resource.targetRole === "BUYER") return actor.canBuy;
      if (resource.targetRole === "SELLER") return actor.isSeller;
      if (resource.targetRole === "ADMIN") return actor.isAdmin;
      return false;
    }

    case "favorite:toggle":
      return actor.activeRole === "BUYER";

    case "reservation:confirm_complete":
      return (
        actor.activeRole === "BUYER" &&
        Boolean(resource?.buyerId) &&
        resource!.buyerId === actor.userId
      );

    case "reservation:create":
      // Must pass target vehicle's sellerId so self-purchase is strictly prevented.
      return (
        actor.activeRole === "BUYER" &&
        Boolean(resource?.sellerId) &&
        resource!.sellerId !== actor.userId
      );

    case "vehicle:create":
    case "vehicle:seller_list":
    case "image:upload":
    case "analytics:seller_read":
      return actor.activeRole === "SELLER" && actor.isSeller;

    case "vehicle:update":
    case "vehicle:delete":
    case "reservation:accept":
    case "reservation:reject":
      return (
        actor.activeRole === "SELLER" &&
        actor.isSeller &&
        Boolean(resource?.sellerId) &&
        resource!.sellerId === actor.userId
      );

    case "reservation:read":
    case "reservation:cancel":
      if (actor.activeRole === "BUYER") {
        return Boolean(resource?.buyerId) && resource!.buyerId === actor.userId;
      }
      if (actor.activeRole === "SELLER") {
        return (
          actor.isSeller &&
          Boolean(resource?.sellerId) &&
          resource!.sellerId === actor.userId
        );
      }
      if (actor.activeRole === "ADMIN") {
        return actor.isAdmin;
      }
      return false;

    case "admin:dashboard_read":
    case "admin:moderate_vehicle":
    case "admin:manage_user":
    case "admin:export_csv":
    case "admin:audit_read":
      return actor.activeRole === "ADMIN" && actor.isAdmin;

    default:
      return false;
  }
}

/** Assert permission in Service layer, throwing standardized 401 or 403 ApiError. */
export function assertCan(
  actor: AuthActor | null | undefined,
  action: PolicyAction,
  resource?: PolicyResource,
  customForbiddenMessage?: string,
): asserts actor is AuthActor {
  if (!actor) {
    throw unauthorized();
  }
  if (actor.status !== "ACTIVE") {
    throw forbidden("该账号已被封禁，请联系平台管理员");
  }
  if (!can(actor, action, resource)) {
    throw forbidden(customForbiddenMessage ?? "当前登录身份或权限不允许此操作");
  }
}
