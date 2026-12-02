import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { vehicleUpdateSchema } from "@/lib/validation/transaction";
import { deleteVehicle, updateVehicle } from "@/server/services/vehicle.service";

export const PATCH = withApi({ auth: "required", bodySchema: vehicleUpdateSchema }, async ({ session, params, body }) =>
  NextResponse.json(await updateVehicle(session!.actor, params.id, body)),
);

export const DELETE = withApi({ auth: "required", contentType: "any" }, async ({ session, params }) =>
  NextResponse.json(await deleteVehicle(session!.actor, params.id)),
);
