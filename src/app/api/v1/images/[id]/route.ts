import { notFound } from "@/lib/api/errors";
import { withApi } from "@/lib/api/with-api";
import { getUploadedImageBytes } from "@/server/services/upload.service";

export const dynamic = "force-dynamic";

export const GET = withApi({ auth: "none" }, async ({ params }) => {
  const image = await getUploadedImageBytes(params.id);
  if (!image) throw notFound("该图片不存在");

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(image.sizeBytes),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});
