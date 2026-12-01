import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { stripJpegMetadata } from "@/lib/images/jpeg-strip";

function makeSegment(marker: number, payload: Buffer): Buffer {
  const length = payload.length + 2;
  const header = Buffer.from([0xff, marker, (length >> 8) & 0xff, length & 0xff]);
  return Buffer.concat([header, payload]);
}

function buildSyntheticJpegWithMetadata(): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  const app0 = makeSegment(0xe0, Buffer.from("JFIF\0\x01\x01\x00\x00\x01\x00\x01\x00\x00", "binary"));
  const app1Exif = makeSegment(
    0xe1,
    Buffer.from("Exif\0\0GPS_LAT_31.2749_LON_120.7376_XJTLU", "utf8"),
  );
  const app13Iptc = makeSegment(0xed, Buffer.from("Photoshop 3.0\0AuthorTag", "utf8"));
  const com = makeSegment(0xfe, Buffer.from("Secret phone model iPhone 16", "utf8"));
  const sof0 = makeSegment(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0]));
  const sos = makeSegment(0xda, Buffer.from([1, 1, 0, 0, 63, 0]));
  // Include byte-stuffed 0xFF 0x00 and restart marker 0xFF 0xD0 inside scan data
  const scanData = Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]);
  const eoi = Buffer.from([0xff, 0xd9]);

  return Buffer.concat([soi, app0, app1Exif, app13Iptc, com, sof0, sos, scanData, eoi]);
}

describe("stripJpegMetadata", () => {
  it("strips APP1 (Exif/GPS), APP13, and COM segments while keeping valid JPEG stream", () => {
    const dirty = buildSyntheticJpegWithMetadata();
    expect(dirty.includes(Buffer.from("Exif"))).toBe(true);
    expect(dirty.includes(Buffer.from("GPS_LAT_31.2749"))).toBe(true);

    const clean = stripJpegMetadata(dirty);

    expect(clean[0]).toBe(0xff);
    expect(clean[1]).toBe(0xd8);
    expect(clean[clean.length - 2]).toBe(0xff);
    expect(clean[clean.length - 1]).toBe(0xd9);

    expect(clean.includes(Buffer.from("Exif"))).toBe(false);
    expect(clean.includes(Buffer.from("GPS_LAT_31.2749"))).toBe(false);
    expect(clean.includes(Buffer.from("Photoshop"))).toBe(false);
    expect(clean.includes(Buffer.from("Secret phone model"))).toBe(false);

    // Essential framing segments remain intact
    expect(clean.includes(Buffer.from("JFIF"))).toBe(true);
    expect(clean.includes(Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]))).toBe(true);

    // Idempotent when run a second time
    expect(stripJpegMetadata(clean).equals(clean)).toBe(true);
  });

  it("rejects PNG, SVG, empty, and malformed inputs with 422", () => {
    const samples = [
      Buffer.alloc(0),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), // PNG
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', "utf8"), // SVG
      Buffer.from([0xff, 0xd8, 0xff, 0xd9]), // Missing SOS
      Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x50, 0x45, 0x78]), // Truncated APP1
    ];

    for (const sample of samples) {
      expect(() => stripJpegMetadata(sample)).toThrowError(ApiError);
      try {
        stripJpegMetadata(sample);
      } catch (err) {
        expect((err as ApiError).status).toBe(422);
      }
    }
  });

  it("rejects payloads exceeding maxBytes with 413", () => {
    const big = Buffer.alloc(1024, 0x11);
    big[0] = 0xff;
    big[1] = 0xd8;
    try {
      stripJpegMetadata(big, 512);
      expect.unreachable("should have thrown 413");
    } catch (err) {
      expect((err as ApiError).status).toBe(413);
    }
  });
});
