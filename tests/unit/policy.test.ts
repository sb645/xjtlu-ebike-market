import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { assertCan, can, type AuthActor, type PolicyAction, type PolicyResource } from "@/lib/auth/policy";

const buyerOnly: AuthActor = {
  userId: "user-buyer",
  activeRole: "BUYER",
  canBuy: true,
  isSeller: false,
  isAdmin: false,
  status: "ACTIVE",
};

const dualUserAsBuyer: AuthActor = {
  userId: "user-dual",
  activeRole: "BUYER",
  canBuy: true,
  isSeller: true,
  isAdmin: false,
  status: "ACTIVE",
};

const dualUserAsSeller: AuthActor = {
  userId: "user-dual",
  activeRole: "SELLER",
  canBuy: true,
  isSeller: true,
  isAdmin: false,
  status: "ACTIVE",
};

const staleSellerSession: AuthActor = {
  userId: "user-stale",
  activeRole: "SELLER",
  canBuy: true,
  isSeller: false,
  isAdmin: false,
  status: "ACTIVE",
};

const adminActor: AuthActor = {
  userId: "user-admin",
  activeRole: "ADMIN",
  canBuy: false,
  isSeller: false,
  isAdmin: true,
  status: "ACTIVE",
};

const bannedSeller: AuthActor = {
  userId: "user-banned",
  activeRole: "SELLER",
  canBuy: true,
  isSeller: true,
  isAdmin: false,
  status: "BANNED",
};

describe("RBAC policy matrix", () => {
  const cases: Array<{
    name: string;
    actor: AuthActor | null;
    action: PolicyAction;
    resource?: PolicyResource;
    expected: boolean;
  }> = [
    { name: "unauthenticated cannot create reservation", actor: null, action: "reservation:create", resource: { sellerId: "user-dual" }, expected: false },
    { name: "buyer can favorite", actor: buyerOnly, action: "favorite:toggle", expected: true },
    { name: "buyer can reserve other's vehicle", actor: buyerOnly, action: "reservation:create", resource: { sellerId: "user-dual" }, expected: true },
    { name: "buyer cannot reserve own vehicle", actor: dualUserAsBuyer, action: "reservation:create", resource: { sellerId: "user-dual" }, expected: false },
    { name: "buyer cannot reserve without sellerId", actor: buyerOnly, action: "reservation:create", expected: false },
    { name: "buyer cannot create vehicle even if isSeller=true", actor: dualUserAsBuyer, action: "vehicle:create", expected: false },
    { name: "buyer without seller can enable seller", actor: buyerOnly, action: "seller:enable", expected: true },
    { name: "buyer without seller cannot switch to SELLER", actor: buyerOnly, action: "role:switch", resource: { targetRole: "SELLER" }, expected: false },
    { name: "dual buyer can switch to SELLER", actor: dualUserAsBuyer, action: "role:switch", resource: { targetRole: "SELLER" }, expected: true },
    { name: "dual buyer cannot switch to ADMIN", actor: dualUserAsBuyer, action: "role:switch", resource: { targetRole: "ADMIN" }, expected: false },
    { name: "seller can create vehicle", actor: dualUserAsSeller, action: "vehicle:create", expected: true },
    { name: "seller can upload image", actor: dualUserAsSeller, action: "image:upload", expected: true },
    { name: "seller can read seller analytics", actor: dualUserAsSeller, action: "analytics:seller_read", expected: true },
    { name: "seller can update own vehicle", actor: dualUserAsSeller, action: "vehicle:update", resource: { sellerId: "user-dual" }, expected: true },
    { name: "seller cannot update someone else's vehicle", actor: dualUserAsSeller, action: "vehicle:update", resource: { sellerId: "other-seller" }, expected: false },
    { name: "seller can accept reservation for own vehicle", actor: dualUserAsSeller, action: "reservation:accept", resource: { sellerId: "user-dual" }, expected: true },
    { name: "seller cannot accept reservation for other vehicle", actor: dualUserAsSeller, action: "reservation:accept", resource: { sellerId: "other-seller" }, expected: false },
    { name: "seller activeRole cannot favorite or create reservation", actor: dualUserAsSeller, action: "favorite:toggle", expected: false },
    { name: "seller activeRole cannot create reservation", actor: dualUserAsSeller, action: "reservation:create", resource: { sellerId: "other-seller" }, expected: false },
    { name: "stale seller session without DB isSeller is denied", actor: staleSellerSession, action: "vehicle:create", expected: false },
    { name: "buyer can confirm completion on own reservation", actor: buyerOnly, action: "reservation:confirm_complete", resource: { buyerId: "user-buyer" }, expected: true },
    { name: "buyer cannot confirm completion on other's reservation", actor: buyerOnly, action: "reservation:confirm_complete", resource: { buyerId: "other-buyer" }, expected: false },
    { name: "admin can read admin dashboard and export csv", actor: adminActor, action: "admin:dashboard_read", expected: true },
    { name: "admin can export csv", actor: adminActor, action: "admin:export_csv", expected: true },
    { name: "admin can read reservation", actor: adminActor, action: "reservation:read", resource: { buyerId: "a", sellerId: "b" }, expected: true },
    { name: "admin cannot create vehicle", actor: adminActor, action: "vehicle:create", expected: false },
    { name: "banned seller is denied everything", actor: bannedSeller, action: "vehicle:create", expected: false },
    { name: "banned seller cannot switch role", actor: bannedSeller, action: "role:switch", resource: { targetRole: "BUYER" }, expected: false },
  ];

  it.each(cases)("$name", ({ actor, action, resource, expected }) => {
    expect(can(actor, action, resource)).toBe(expected);
  });

  it("assertCan throws 401 when unauthenticated and 403 when forbidden or banned", () => {
    expect(() => assertCan(null, "vehicle:create")).toThrowError(ApiError);
    try {
      assertCan(null, "vehicle:create");
    } catch (err) {
      expect((err as ApiError).status).toBe(401);
    }

    try {
      assertCan(dualUserAsBuyer, "vehicle:create");
    } catch (err) {
      expect((err as ApiError).status).toBe(403);
    }

    try {
      assertCan(bannedSeller, "vehicle:create");
    } catch (err) {
      expect((err as ApiError).status).toBe(403);
    }
  });
});
