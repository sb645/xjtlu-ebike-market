import { ApiError, payloadTooLarge } from "@/lib/api/errors";

export const DEFAULT_MAX_JPEG_BYTES = 300 * 1024; // 300 KB

const STRIPPED_MARKERS = new Set<number>([
  0xe1, // APP1 (EXIF / GPS / XMP)
  0xed, // APP13 (IPTC / Photoshop IRB)
  0xfe, // COM (Comment)
]);

function invalidJpeg(message = "上传文件不是有效的 JPEG 图片或元数据已损坏"): ApiError {
  return new ApiError(422, "INVALID_JPEG", message);
}

/**
 * Pure-JS JPEG segment parser and metadata stripper.
 * Validates JPEG SOI/EOI framing + SOS scan presence, strips APP1 (EXIF/GPS/XMP),
 * APP13, and COM segments, and rejects disguised PNG/SVG/HTML/malformed payloads.
 */
export function stripJpegMetadata(
  input: Uint8Array,
  maxBytes: number = DEFAULT_MAX_JPEG_BYTES,
): Buffer {
  if (!input || input.length === 0) {
    throw invalidJpeg("图片文件为空");
  }
  if (input.length > maxBytes) {
    throw payloadTooLarge(`图片大小不能超过 ${Math.round(maxBytes / 1024)}KB`);
  }
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) {
    throw invalidJpeg("仅支持标准 JPEG/JPG 格式图片");
  }

  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const chunks: Uint8Array[] = [buffer.subarray(0, 2)];

  let offset = 2;
  let foundEoi = false;
  let seenSos = false;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      throw invalidJpeg();
    }

    // Consume 0xFF padding bytes before marker byte.
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) {
      throw invalidJpeg();
    }

    const marker = buffer[offset];
    offset += 1;

    if (marker === 0x00 || marker === 0xd8) {
      throw invalidJpeg();
    }

    // EOI (End of Image)
    if (marker === 0xd9) {
      chunks.push(Uint8Array.from([0xff, 0xd9]));
      foundEoi = true;
      break;
    }

    // Standalone markers without length field (TEM, RST0..RST7)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(Uint8Array.from([0xff, marker]));
      continue;
    }

    if (offset + 2 > buffer.length) {
      throw invalidJpeg();
    }

    const segmentLength = (buffer[offset] << 8) | buffer[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > buffer.length) {
      throw invalidJpeg();
    }

    const segmentData = buffer.subarray(offset, offset + segmentLength);
    offset += segmentLength;

    if (!STRIPPED_MARKERS.has(marker)) {
      chunks.push(Uint8Array.from([0xff, marker]));
      chunks.push(segmentData);
    }

    if (marker === 0xda) {
      seenSos = true;
      const scanStart = offset;
      let scanPos = offset;
      let nextMarkerOffset = -1;

      while (scanPos < buffer.length) {
        if (buffer[scanPos] !== 0xff) {
          scanPos += 1;
          continue;
        }
        if (scanPos + 1 >= buffer.length) {
          throw invalidJpeg();
        }
        const nextByte = buffer[scanPos + 1];
        // Byte-stuffed 0xFF (0xFF 0x00) or restart marker (0xFF 0xD0..0xD7)
        if (nextByte === 0x00 || (nextByte >= 0xd0 && nextByte <= 0xd7)) {
          scanPos += 2;
          continue;
        }
        // Padding 0xFF before real marker
        if (nextByte === 0xff) {
          scanPos += 1;
          continue;
        }
        nextMarkerOffset = scanPos;
        break;
      }

      if (nextMarkerOffset === -1) {
        throw invalidJpeg();
      }

      chunks.push(buffer.subarray(scanStart, nextMarkerOffset));
      offset = nextMarkerOffset;
    }
  }

  if (!foundEoi || !seenSos) {
    throw invalidJpeg();
  }

  return Buffer.concat(chunks);
}
