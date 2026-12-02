import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { getSellerDashboardAnalytics } from "@/server/services/seller-analytics.service";

export const dynamic = "force-dynamic";

export const GET = withApi(
  { auth: "required" },
  async ({ session }) => NextResponse.json(await getSellerDashboardAnalytics(session?.actor)),
);
