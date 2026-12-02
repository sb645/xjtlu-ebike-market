import { unsupportedMediaType } from "@/lib/api/errors";
import { assertCan, type AuthActor } from "@/lib/auth/policy";
import { DEFAULT_MAX_JPEG_BYTES, stripJpegMetadata } from "@/lib/images/jpeg-strip";
import { prisma } from "@/lib/prisma";
import type { UploadedImageDto } from "@/types/transaction";

const allowedMimeTypes = new Set(["image/jpeg", "image/jpg", "application/octet-stream"]);

export async function uploadJpegImage(
  actor: AuthActor,
  bytes: Uint8Array,
  declaredMimeType?: string,
): Promise<UploadedImageDto> {
  assertCan(actor, "image:upload");
  const declaredType = declaredMimeType?.split(";", 1)[0].trim().toLowerCase();
  if (declaredType && !allowedMimeTypes.has(declaredType)) {
    throw unsupportedMediaType("仅支持上传 JPEG/JPG 格式图片");
  }

  const clean = stripJpegMetadata(bytes, DEFAULT_MAX_JPEG_BYTES);
  const { id, sizeBytes } = await prisma.uploadedImage.create({
    data: {
      uploaderId: actor.userId,
      mimeType: "image/jpeg",
      sizeBytes: clean.length,
      data: new Uint8Array(clean),
    },
    select: { id: true, sizeBytes: true },
  });
  return { id, url: "/api/v1/images/" + id, mimeType: "image/jpeg", sizeBytes };
}

export async function getUploadedImageBytes(
  imageId: string,
): Promise<{ data: Uint8Array; sizeBytes: number } | null> {
  if (!/^[a-zA-Z0-9_-]+$/.test(imageId)) return null;
  return prisma.uploadedImage.findUnique({
    where: { id: imageId },
    select: { data: true, sizeBytes: true },
  });
}
