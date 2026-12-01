import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { attachSessionCookie } from "@/lib/auth/cookies";
import { loginSchema } from "@/lib/validation/auth";
import { loginUser } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "none",
    bodySchema: loginSchema,
  },
  async ({ req, body }) => {
    const result = await loginUser(body);
    const response = NextResponse.json({
      user: result.user,
      activeRole: result.activeRole,
      needsSellerActivation: result.needsSellerActivation,
    });
    return attachSessionCookie(response, req, result.rawToken, result.expiresAt);
  },
);
