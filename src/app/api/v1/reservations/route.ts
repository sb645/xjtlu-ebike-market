import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { createReservationSchema } from "@/lib/validation/transaction";
import { createReservation } from "@/server/services/reservation.service";

export const POST = withApi({ auth: "required", bodySchema: createReservationSchema }, async ({ session, body }) =>
  NextResponse.json(await createReservation(session!.actor, body), { status: 201 }),
);
