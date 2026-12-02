import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { cancelReservation } from "@/server/services/reservation.service";

export const POST = withApi({ auth: "required", contentType: "any" }, async ({ session, params }) =>
  NextResponse.json(await cancelReservation(session!.actor, params.id)),
);
