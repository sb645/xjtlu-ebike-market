import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { vehicleCreateSchema } from "@/lib/validation/transaction";
import { createVehicle } from "@/server/services/vehicle.service";

export const POST = withApi({ auth: "required", bodySchema: vehicleCreateSchema }, async ({ session, body }) =>
  NextResponse.json(await createVehicle(session!.actor, body), { status: 201 }),
);
