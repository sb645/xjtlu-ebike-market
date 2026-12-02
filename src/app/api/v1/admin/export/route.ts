import { withApi } from "@/lib/api/with-api";
import { adminExportSchema } from "@/lib/validation/admin";
import { exportAdminCsv } from "@/server/services/admin.service";

export const POST = withApi({ auth: "required", bodySchema: adminExportSchema }, async ({ session, body }) => {
  const { csv, filename } = await exportAdminCsv(session?.actor, body);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
});
