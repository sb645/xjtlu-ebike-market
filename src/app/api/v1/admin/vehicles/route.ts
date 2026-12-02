import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { adminVehiclesQuerySchema } from "@/lib/validation/admin";
import { listAdminVehicles } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";

export const GET = withApi(
  { auth: "required", querySchema: adminVehiclesQuerySchema },
  async ({ session, query }) => NextResponse.json(await listAdminVehicles(session?.actor, query)),
);
