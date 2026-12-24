import sharp from "sharp";
import { extractKeypoints, WORDS, type Keypoints } from "./keypoints.ts";

/** Raise when extraction changes: older rows are then re-indexed at the next start. */
export const FEATURE_VERSION = 1;
const SIDE = 480;
const THUMB = 16;
const THUMB_BYTES = THUMB * THUMB;
const DESIGN_POINTS = 320;
const QUERY_POINTS = 380;

export type Features = { thumb: Int8Array; points: Keypoints };

/** Zero-mean 16×16 thumbnail, scaled to the full int8 range so brightness and contrast do not matter. */
async function thumbnail(gray: Buffer, width: number, height: number): Promise<Int8Array> {
  const small = await sharp(gray, { raw: { width, height, channels: 1 } }).resize(THUMB, THUMB, { fit: "fill" }).grayscale().raw().toBuffer();
  let mean = 0;
  for (const value of small) mean += value / small.length;
  let peak = 1;
  for (const value of small) peak = Math.max(peak, Math.abs(value - mean));
  return Int8Array.from(small, (value) => Math.round(((value - mean) / peak) * 127));
}

export async function readFeatures(source: string | Buffer, kind: "design" | "query"): Promise<Features> {
  const upright = await sharp(source, { limitInputPixels: 40_000_000 })
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize({ width: SIDE, height: SIDE, fit: "inside" })
    .grayscale()
    .png({ compressionLevel: 1 })
    .toBuffer();
  // Cut plain borders (screenshot margins, white padding). A picture without any keeps its size.
  const { data, info } = await sharp(upright)
    .trim({ threshold: 18 })
    .toBuffer({ resolveWithObject: true })
    .then((trimmed) => (trimmed.info.width < 64 || trimmed.info.height < 64 ? upright : trimmed.data), () => upright)
    .then((buffer) => sharp(buffer).resize({ width: SIDE, height: SIDE, fit: "inside" }).grayscale().raw().toBuffer({ resolveWithObject: true }));

  const image = { data: new Uint8Array(data), width: info.width, height: info.height };
  return {
    thumb: await thumbnail(data, info.width, info.height),
    points: extractKeypoints(image, kind === "design" ? DESIGN_POINTS : QUERY_POINTS),
  };
}

/** Layout: thumb | count u16 | x,y u16 pairs (×16) | descriptors. */
export function packFeatures({ thumb, points }: Features): Buffer {
  const out = Buffer.alloc(THUMB_BYTES + 2 + points.count * (4 + WORDS * 4));
  Buffer.from(thumb.buffer, thumb.byteOffset, thumb.byteLength).copy(out, 0);
  let at = out.writeUInt16LE(points.count, THUMB_BYTES);
  for (let i = 0; i < points.count; i += 1) {
    at = out.writeUInt16LE(Math.round(points.x[i]! * 16), at);
    at = out.writeUInt16LE(Math.round(points.y[i]! * 16), at);
  }
  for (const word of points.descriptors) at = out.writeUInt32LE(word, at);
  return out;
}

export function unpackFeatures(packed: Buffer): Features {
  const count = packed.readUInt16LE(THUMB_BYTES);
  if (packed.length !== THUMB_BYTES + 2 + count * (4 + WORDS * 4)) throw new Error("Damaged picture index row");
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  let at = THUMB_BYTES + 2;
  for (let i = 0; i < count; i += 1, at += 4) {
    x[i] = packed.readUInt16LE(at) / 16;
    y[i] = packed.readUInt16LE(at + 2) / 16;
  }
  const descriptors = new Uint32Array(count * WORDS);
  for (let i = 0; i < descriptors.length; i += 1, at += 4) descriptors[i] = packed.readUInt32LE(at);
  return { thumb: Int8Array.from(packed.subarray(0, THUMB_BYTES), (value) => (value << 24) >> 24), points: { count, x, y, descriptors } };
}
