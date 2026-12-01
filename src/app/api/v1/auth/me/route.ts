import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";

export const dynamic = "force-dynamic";

export const GET = withApi({ auth: "optional" }, async ({ session }) => {
  const demoMode = process.env.DEMO_MODE === "true";

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      activeRole: null,
      user: null,
      demoMode,
    });
  }

  return NextResponse.json({
    authenticated: true,
    activeRole: session.activeRole,
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      studentVerified: session.user.studentVerified,
      canBuy: session.user.canBuy,
      isSeller: session.user.isSeller,
      isAdmin: session.user.isAdmin,
      campusZone: session.user.campusZone,
      contactWechat: session.user.contactWechat,
      contactPhone: session.user.contactPhone,
    },
    demoMode,
  });
});
