import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { adminUsersQuerySchema } from "@/lib/validation/admin";
import { listAdminUsers } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";

export const GET = withApi(
  { auth: "required", querySchema: adminUsersQuerySchema },
  async ({ session, query }) => NextResponse.json(await listAdminUsers(session?.actor, query)),
);
