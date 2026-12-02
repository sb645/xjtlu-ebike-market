import { NextResponse } from "next/server";
import { withApi } from "@/lib/api/with-api";
import { adminAuditQuerySchema } from "@/lib/validation/admin";
import { listAdminAuditLogs } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";

export const GET = withApi(
  { auth: "required", querySchema: adminAuditQuerySchema },
  async ({ session, query }) => NextResponse.json(await listAdminAuditLogs(session?.actor, query)),
);
