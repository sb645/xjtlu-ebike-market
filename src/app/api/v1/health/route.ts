import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";

export const dynamic = "force-dynamic";

export const GET = withApi({ auth: "none" }, async () => {
  return NextResponse.json({
    ok: true,
    service: "xjtlu-ebike-market",
    timestamp: new Date().toISOString(),
  });
});
