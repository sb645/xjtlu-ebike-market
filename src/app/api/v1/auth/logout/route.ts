import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { logoutSession } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "required",
  },
  async ({ req, session }) => {
    await logoutSession(session!.sessionId);
    const response = NextResponse.json({ ok: true });
    return clearSessionCookie(response, req);
  },
);
