import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withApi } from "@/lib/api/with-api";
import { shouldUseSecureCookie } from "@/lib/auth/session";
import { recordVehicleView } from "@/server/services/analytics.service";

export const dynamic = "force-dynamic";

const VISITOR_COOKIE = "xjtlu_visitor_id";
const VISITOR_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const POST = withApi(
  { auth: "optional", bodySchema: z.object({ vehicleId: z.string().trim().min(1).max(64) }) },
  async ({ req, session, body }) => {
    const cookie = req.cookies.get(VISITOR_COOKIE)?.value;
    const visitorId = cookie && VISITOR_ID_PATTERN.test(cookie) ? cookie.toLowerCase() : randomUUID();
    const visitorKey = session ? `user:${session.user.id}` : `anon:${visitorId}`;
    const response = NextResponse.json(await recordVehicleView({ vehicleId: body.vehicleId, session, visitorKey }));
    if (!session && cookie !== visitorId) {
      response.cookies.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        secure: shouldUseSecureCookie(req.url, req.headers),
        path: "/",
        maxAge: 86400 * 180,
      });
    }
    return response;
  },
);
