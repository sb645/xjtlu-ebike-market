import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { attachSessionCookie } from "@/lib/auth/cookies";
import { registerSchema } from "@/lib/validation/auth";
import { registerUser } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "none",
    bodySchema: registerSchema,
  },
  async ({ req, body }) => {
    const result = await registerUser(body);
    const response = NextResponse.json(
      {
        user: result.user,
        activeRole: result.activeRole,
      },
      { status: 201 },
    );
    return attachSessionCookie(response, req, result.rawToken, result.expiresAt);
  },
);
