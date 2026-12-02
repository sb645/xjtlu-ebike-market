import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { adminManageUserSchema } from "@/lib/validation/admin";
import { updateUserStatus } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";

export const PATCH = withApi(
  { auth: "required", bodySchema: adminManageUserSchema },
  async ({ session, params, body }) => NextResponse.json(await updateUserStatus(session?.actor, params.id, body)),
);
