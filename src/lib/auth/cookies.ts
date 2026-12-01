import type { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, shouldUseSecureCookie } from "@/lib/auth/session";

export function attachSessionCookie(
  response: NextResponse,
  req: NextRequest,
  rawToken: string,
  expiresAt: Date,
): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: rawToken,
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req.url, req.headers),
    path: "/",
    expires: expiresAt,
  });
  return response;
}

export function clearSessionCookie(
  response: NextResponse,
  req: NextRequest,
): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req.url, req.headers),
    path: "/",
    maxAge: 0,
  });
  return response;
}
