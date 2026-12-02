import { NextResponse } from "next/server";
import { z } from "zod";
import { withApi } from "@/lib/api/with-api";
import { getAdminDashboardAnalytics } from "@/server/services/analytics.service";

export const dynamic = "force-dynamic";

export const GET = withApi(
  { auth: "required", querySchema: z.object({ range: z.enum(["7d", "30d", "90d", "180d"]).default("30d") }) },
  async ({ session, query }) =>
    NextResponse.json(await getAdminDashboardAnalytics(session!.actor, query.range)),
);
