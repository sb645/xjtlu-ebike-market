import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { confirmReservationSchema } from "@/lib/validation/transaction";
import { confirmReservationComplete } from "@/server/services/reservation.service";

export const POST = withApi({ auth: "required", bodySchema: confirmReservationSchema }, async ({ session, params, body }) =>
  NextResponse.json(await confirmReservationComplete(session!.actor, params.id, body)),
);
