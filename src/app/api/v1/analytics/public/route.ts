import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { getPublicMarketInsights } from "@/server/services/market.service";

export const dynamic = "force-dynamic";

export const GET = withApi({ auth: "none" }, async () =>
  NextResponse.json(await getPublicMarketInsights()),
);
