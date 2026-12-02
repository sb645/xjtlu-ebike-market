import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { adminModerateVehicleSchema } from "@/lib/validation/admin";
import { moderateVehicle } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  { auth: "required", bodySchema: adminModerateVehicleSchema },
  async ({ session, params, body }) => NextResponse.json(await moderateVehicle(session?.actor, params.id, body)),
);
