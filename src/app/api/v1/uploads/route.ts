import { NextResponse } from "next/server";
import { payloadTooLarge, unprocessable } from "@/lib/api/errors";
import { withApi } from "@/lib/api/with-api";
import { DEFAULT_MAX_JPEG_BYTES } from "@/lib/images/jpeg-strip";
import { uploadJpegImage } from "@/server/services/upload.service";

export const POST = withApi({ auth: "required", contentType: "multipart" }, async ({ req, session }) => {
  const formData = await req.formData().catch(() => {
    throw unprocessable("无法读取上传表单");
  });
  const file = formData.get("file");
  if (!(file instanceof Blob)) throw unprocessable("请选择要上传的 JPEG 图片");
  if (file.size > DEFAULT_MAX_JPEG_BYTES) {
    throw payloadTooLarge(`图片大小不能超过 ${DEFAULT_MAX_JPEG_BYTES / 1024}KB`);
  }
  const image = await uploadJpegImage(session!.actor, new Uint8Array(await file.arrayBuffer()), file.type);
  return NextResponse.json(image, { status: 201 });
});
