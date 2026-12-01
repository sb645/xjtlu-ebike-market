import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { enableSellerSchema } from "@/lib/validation/auth";
import { enableSellerCapability } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "required",
    bodySchema: enableSellerSchema,
  },
  async ({ session, body }) => {
    const result = await enableSellerCapability(session!, body);
    return NextResponse.json(result);
  },
);
