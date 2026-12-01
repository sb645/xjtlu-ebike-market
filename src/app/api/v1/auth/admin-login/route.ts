import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { attachSessionCookie } from "@/lib/auth/cookies";
import { adminLoginSchema } from "@/lib/validation/auth";
import { loginAdmin } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "none",
    bodySchema: adminLoginSchema,
  },
  async ({ req, body }) => {
    const result = await loginAdmin(body);
    const response = NextResponse.json({
      user: result.user,
      activeRole: result.activeRole,
    });
    return attachSessionCookie(response, req, result.rawToken, result.expiresAt);
  },
);
