import { describe, expect, it } from "vitest";
import { CAMPUS_OF_ZONE, CAMPUS_ZONES_BY_CAMPUS } from "@/lib/constants/xjtlu";
import {
  adminLoginSchema,
  enableSellerSchema,
  loginSchema,
  registerSchema,
  switchRoleSchema,
} from "@/lib/validation/auth";
import { parseMarketSearchParams } from "@/server/services/market.service";

describe("auth Zod validation schemas", () => {
  it("registerSchema rejects admin privilege escalation and enforces seller contact info", () => {
    const adminAttempt = registerSchema.safeParse({
      email: "hacker@student.xjtlu.edu.cn",
      password: "Password123!",
      name: "测试",
      campusZone: "WENXING",
      accountType: "admin",
    });
    expect(adminAttempt.success).toBe(false);

    const sellerNoContact = registerSchema.safeParse({
      email: "seller@student.xjtlu.edu.cn",
      password: "Password123!",
      name: "陈思远",
      campusZone: "WENXING",
      accountType: "seller",
    });
    expect(sellerNoContact.success).toBe(false);

    const sellerOk = registerSchema.safeParse({
      email: "seller@student.xjtlu.edu.cn",
      password: "Password123!",
      name: "陈思远",
      campusZone: "SUZHOU_CAMPUS",
      accountType: "seller",
      contactWechat: "siyuan_xjtlu",
    });
    expect(sellerOk.success).toBe(true);

    const buyerOk = registerSchema.safeParse({
      email: "buyer@student.xjtlu.edu.cn",
      password: "Password123!",
      name: "王一诺",
      campusZone: "WENCUI",
      accountType: "buyer",
    });
    expect(buyerOk.success).toBe(true);

    const shortPw = registerSchema.safeParse({
      email: "buyer@student.xjtlu.edu.cn",
      password: "123",
      name: "王一诺",
      campusZone: "TAICANG",
      accountType: "buyer",
    });
    expect(shortPw.success).toBe(false);
  });

  it("maps the 2 XJTLU campuses and 4 Suzhou dorms consistently", () => {
    expect(CAMPUS_ZONES_BY_CAMPUS.SUZHOU).toEqual([
      "WENXING",
      "WENYUAN",
      "WENHUI",
      "WENCUI",
      "SUZHOU_CAMPUS",
    ]);
    expect(CAMPUS_ZONES_BY_CAMPUS.TAICANG).toEqual(["TAICANG"]);
    expect(CAMPUS_OF_ZONE.WENXING).toBe("SUZHOU");
    expect(CAMPUS_OF_ZONE.SUZHOU_CAMPUS).toBe("SUZHOU");
    expect(CAMPUS_OF_ZONE.TAICANG).toBe("TAICANG");

    expect(parseMarketSearchParams({ campus: "SUZHOU" })).toMatchObject({
      campus: "SUZHOU",
      campusZone: undefined,
    });
    expect(
      parseMarketSearchParams({ campus: "SUZHOU", campusZone: "WENYUAN" }),
    ).toMatchObject({
      campus: undefined,
      campusZone: "WENYUAN",
    });
  });

  it("loginSchema enforces BUYER or SELLER role selection", () => {
    expect(
      loginSchema.safeParse({
        email: "buyer@student.xjtlu.edu.cn",
        password: "Xjtlu2026!",
        role: "BUYER",
      }).success,
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "admin@xjtlu.edu.cn",
        password: "Xjtlu2026!",
        role: "ADMIN",
      }).success,
    ).toBe(false);
  });

  it("switchRoleSchema rejects switching to ADMIN", () => {
    expect(switchRoleSchema.safeParse({ targetRole: "SELLER" }).success).toBe(true);
    expect(switchRoleSchema.safeParse({ targetRole: "ADMIN" }).success).toBe(false);
  });

  it("enableSellerSchema requires at least one contact method", () => {
    expect(enableSellerSchema.safeParse({}).success).toBe(false);
    expect(
      enableSellerSchema.safeParse({ contactPhone: "13812345678" }).success,
    ).toBe(true);
  });

  it("adminLoginSchema validates email and password", () => {
    expect(
      adminLoginSchema.safeParse({
        email: "admin@xjtlu.edu.cn",
        password: "Xjtlu2026!",
      }).success,
    ).toBe(true);
  });
});
