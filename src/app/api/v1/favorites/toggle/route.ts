import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { favoriteToggleSchema } from "@/lib/validation/transaction";
import { toggleFavorite } from "@/server/services/favorite.service";

export const POST = withApi({ auth: "required", bodySchema: favoriteToggleSchema }, async ({ session, body }) =>
  NextResponse.json(await toggleFavorite(session!.actor, body.vehicleId)),
);
