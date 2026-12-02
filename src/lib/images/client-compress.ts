/**
 * Browser-only image compression helper.
 *
 * Re-encodes any user-selected photo (JPEG / PNG / WebP) into a JPEG through a
 * `<canvas>`, which also strips EXIF / GPS metadata because only pixels are
 * copied. Transparent areas are flattened onto white so PNGs never turn black.
 */

export interface CompressImageOptions {
  /** Longest edge (px) after resizing. Defaults to 1200. */
  maxEdge?: number;
  /** Preferred upper bound in bytes; qualities are stepped down until met. Defaults to 200 KB. */
  targetBytes?: number;
  /** Hard upper bound in bytes; above this the image is rejected. Defaults to 290 KB. */
  maxBytes?: number;
}

const QUALITY_STEPS = [0.86, 0.78, 0.7, 0.6, 0.5] as const;
const FALLBACK_SCALE = 0.75;
const FALLBACK_QUALITY = 0.6;
const TOO_LARGE_MESSAGE = "图片体积过大，请选择更清晰或体积更小的照片";

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

function loadViaImageElement(file: File): Promise<DecodedImage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("无法读取该图片，请确认文件为 JPG / PNG / WebP 格式"));
    };
    img.src = objectUrl;
  });
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      // `imageOrientation: "from-image"` keeps phone photos upright after EXIF is dropped.
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Some browsers reject options or certain encodings; fall back to <img>.
    }
  }
  return loadViaImageElement(file);
}

function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function drawToCanvas(image: DecodedImage, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("当前浏览器不支持图片压缩，请更换浏览器后重试");
  }
  // White matte first so transparent PNG / WebP pixels don't encode as black.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image.source, 0, 0, width, height);
  return canvas;
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("图片编码失败，请换一张照片重试"));
      },
      "image/jpeg",
      quality,
    );
  });
}

function toJpegFileName(originalName: string): string {
  const base = originalName.replace(/\.[^./\\]+$/, "").trim() || "photo";
  return `${base}.jpg`;
}

/**
 * Compress an image file into a JPEG `File` whose longest edge is `<= maxEdge`
 * and whose size is ideally `<= targetBytes` and never `> maxBytes`.
 */
export async function compressImageToJpeg(
  file: File,
  options: CompressImageOptions = {},
): Promise<File> {
  const { maxEdge = 1200, targetBytes = 200 * 1024, maxBytes = 290 * 1024 } = options;

  if (!file.type.startsWith("image/")) {
    throw new Error("仅支持上传图片文件（JPG / PNG / WebP）");
  }

  const image = await decodeImage(file);
  try {
    if (!image.width || !image.height) {
      throw new Error("无法读取图片尺寸，请换一张照片重试");
    }

    const size = fitWithin(image.width, image.height, maxEdge);
    const canvas = drawToCanvas(image, size.width, size.height);

    let best: Blob | null = null;
    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToJpeg(canvas, quality);
      best = blob;
      if (blob.size <= targetBytes) break;
    }

    if (!best || best.size > maxBytes) {
      const smaller = drawToCanvas(
        image,
        Math.max(1, Math.round(size.width * FALLBACK_SCALE)),
        Math.max(1, Math.round(size.height * FALLBACK_SCALE)),
      );
      best = await canvasToJpeg(smaller, FALLBACK_QUALITY);
      if (best.size > maxBytes) {
        throw new Error(TOO_LARGE_MESSAGE);
      }
    }

    return new File([best], toJpegFileName(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    image.release();
  }
}
