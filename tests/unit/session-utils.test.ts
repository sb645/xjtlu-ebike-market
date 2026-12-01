import { afterEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  generateSessionToken,
  hashSessionToken,
  sanitizeNextPath,
  shouldUseSecureCookie,
} from "@/lib/auth/session";

const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
});

describe("password & session utilities", () => {
  it("hashes and verifies passwords with scrypt and unique random salts", async () => {
    const h1 = await hashPassword("Xjtlu2026!");
    const h2 = await hashPassword("Xjtlu2026!");

    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$")).toBe(true);
    await expect(verifyPassword("Xjtlu2026!", h1)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass!", h1)).resolves.toBe(false);
    await expect(verifyPassword("Xjtlu2026!", "invalid$hash")).resolves.toBe(false);
  });

  it("generates unique session tokens and deterministic SHA-256 digests", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).not.toBe(t2);
    expect(hashSessionToken(t1)).toHaveLength(64);
    expect(hashSessionToken(t1)).toBe(hashSessionToken(t1));
  });

  it("sanitizes next redirect path against open redirects", () => {
    expect(sanitizeNextPath("/vehicles/123?tab=spec#price")).toBe(
      "/vehicles/123?tab=spec#price",
    );
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.com/phish")).toBe("/");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/");
    expect(sanitizeNextPath("/safe\nheader")).toBe("/");
    expect(sanitizeNextPath(undefined, "/market")).toBe("/market");
  });

  it("determines Secure cookie flag by protocol/env override rather than NODE_ENV", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    expect(
      shouldUseSecureCookie("http://localhost:3000/login", new Headers(), "auto"),
    ).toBe(false);

    const httpsForwarded = new Headers({ "x-forwarded-proto": "https" });
    expect(
      shouldUseSecureCookie("http://internal:3000/login", httpsForwarded, "auto"),
    ).toBe(true);

    expect(
      shouldUseSecureCookie("https://xjtlu-ebike.vercel.app/login", new Headers(), "auto"),
    ).toBe(true);

    expect(
      shouldUseSecureCookie("http://localhost:3000/login", new Headers(), "true"),
    ).toBe(true);

    expect(
      shouldUseSecureCookie("https://xjtlu-ebike.vercel.app/login", new Headers(), "false"),
    ).toBe(false);
  });
});
