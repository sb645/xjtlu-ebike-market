import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { switchRoleSchema } from "@/lib/validation/auth";
import { switchActiveRole } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

export const POST = withApi(
  {
    auth: "required",
    bodySchema: switchRoleSchema,
  },
  async ({ session, body }) => {
    const result = await switchActiveRole(session!, body.targetRole);
    return NextResponse.json(result);
  },
);
