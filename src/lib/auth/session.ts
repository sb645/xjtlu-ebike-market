import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { ActiveRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthActor } from "@/lib/auth/policy";

export const SESSION_COOKIE_NAME = "xjtlu_ebike_session";
export const SESSION_TTL_DAYS = 7;

export interface SessionContext {
  sessionId: string;
  actor: AuthActor;
  user: {
    id: string;
    email: string;
    name: string;
    studentVerified: boolean;
    canBuy: boolean;
    isSeller: boolean;
    isAdmin: boolean;
    campusZone: string;
    contactWechat: string | null;
    contactPhone: string | null;
  };
  activeRole: ActiveRole;
  expiresAt: Date;
}

/** Generate a cryptographically random opaque session token (43 chars base64url). */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Compute SHA-256 hex digest of an opaque session token for DB storage. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Determine whether the session cookie should carry the `Secure` attribute.
 * Never binds blindly to NODE_ENV so local `next start` on http://localhost works in Safari.
 */
export function shouldUseSecureCookie(
  requestUrl: string,
  headers: Headers,
  envValue: string | undefined = process.env.COOKIE_SECURE,
): boolean {
  const normalizedEnv = envValue?.trim().toLowerCase();
  if (normalizedEnv === "true") {
    return true;
  }
  if (normalizedEnv === "false") {
    return false;
  }

  const forwardedProto = headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const primaryProto = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (primaryProto === "https") return true;
    if (primaryProto === "http") return false;
  }

  try {
    return new URL(requestUrl).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Sanitize post-login `next` redirect targets to prevent open redirects.
 * Only permits same-origin relative paths starting with a single `/`.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (!next || typeof next !== "string") {
    return fallback;
  }

  // Reject control characters or backslashes that browsers may normalize weirdly.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) {
    return fallback;
  }

  if (!next.startsWith("/") || next.startsWith("//")) {
    return fallback;
  }

  try {
    const parsed = new URL(next, "https://xjtlu.local");
    if (parsed.origin !== "https://xjtlu.local") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/** Extract cookie value from a raw Cookie header when NextRequest cookies aren't populated. */
function extractCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

/** Load and validate a session context by raw session token string. */
export async function resolveSessionByToken(
  rawToken: string | undefined,
): Promise<SessionContext | null> {
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const record = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          studentVerified: true,
          canBuy: true,
          isSeller: true,
          isAdmin: true,
          campusZone: true,
          contactWechat: true,
          contactPhone: true,
          status: true,
        },
      },
    },
  });

  if (!record) {
    return null;
  }

  if (record.expiresAt <= new Date() || record.user.status !== "ACTIVE") {
    return null;
  }

  const actor: AuthActor = {
    userId: record.user.id,
    activeRole: record.activeRole,
    canBuy: record.user.canBuy,
    isSeller: record.user.isSeller,
    isAdmin: record.user.isAdmin,
    status: record.user.status,
  };

  return {
    sessionId: record.id,
    actor,
    user: {
      id: record.user.id,
      email: record.user.email,
      name: record.user.name,
      studentVerified: record.user.studentVerified,
      canBuy: record.user.canBuy,
      isSeller: record.user.isSeller,
      isAdmin: record.user.isAdmin,
      campusZone: record.user.campusZone,
      contactWechat: record.user.contactWechat,
      contactPhone: record.user.contactPhone,
    },
    activeRole: record.activeRole,
    expiresAt: record.expiresAt,
  };
}

/** Resolve session context from an incoming NextRequest (used by API routes). */
export async function getSessionFromRequest(
  req: NextRequest,
): Promise<SessionContext | null> {
  const token =
    req.cookies.get(SESSION_COOKIE_NAME)?.value ??
    extractCookieFromHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  return resolveSessionByToken(token);
}

/** Resolve session context in Server Components via Next.js async cookies(). */
export async function getSessionContext(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionByToken(token);
}
