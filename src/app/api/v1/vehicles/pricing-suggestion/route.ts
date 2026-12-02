import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { pricingSuggestionQuerySchema } from "@/lib/validation/transaction";
import { getPricingSuggestion } from "@/server/services/vehicle.service";

export const GET = withApi({ auth: "required", querySchema: pricingSuggestionQuerySchema }, async ({ session, query }) =>
  NextResponse.json(await getPricingSuggestion(session!.actor, query)),
);
