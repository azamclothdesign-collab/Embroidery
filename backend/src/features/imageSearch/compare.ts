import { WORDS, type Keypoints } from "./keypoints.ts";

const MAX_DISTANCE = 62;
const HYPOTHESES = 220;

function popcount(value: number): number {
  let v = value - ((value >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

type Match = { q: number; d: number; distance: number };

function nearest(query: Keypoints, design: Keypoints): Match[] {
  const matches: Match[] = [];
  const a = query.descriptors;
  const b = design.descriptors;
  for (let q = 0; q < query.count; q += 1) {
    const qi = q * WORDS;
    let best = MAX_DISTANCE + 1;
    let bestAt = -1;
    for (let d = 0; d < design.count; d += 1) {
      const di = d * WORDS;
      let distance = popcount(a[qi]! ^ b[di]!) + popcount(a[qi + 1]! ^ b[di + 1]!) + popcount(a[qi + 2]! ^ b[di + 2]!);
      if (distance >= best) continue;
      for (let word = 3; word < WORDS && distance < best; word += 1) distance += popcount(a[qi + word]! ^ b[di + word]!);
      if (distance < best) {
        best = distance;
        bestAt = d;
      }
    }
    if (bestAt >= 0) matches.push({ q, d: bestAt, distance: best });
  }
  return matches.sort((m, n) => m.distance - n.distance);
}

/**
 * How many matched points agree on one position, size and rotation of the
 * query inside the design. Unrelated pictures agree on only a handful.
 */
export function agreeingPoints(query: Keypoints, design: Keypoints, tolerance: number): number {
  const matches = nearest(query, design);
  if (matches.length < 4) return 0;

  let seed = 7_919;
  const random = (limit: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % limit;
  };
  const pool = Math.min(matches.length, 90);
  let best = 0;
  for (let round = 0; round < HYPOTHESES; round += 1) {
    const m = matches[random(pool)]!;
    const n = matches[random(pool)]!;
    const dx = design.x[n.d]! - design.x[m.d]!;
    const dy = design.y[n.d]! - design.y[m.d]!;
    const length = dx * dx + dy * dy;
    if (length < 400) continue;
    const qx = query.x[n.q]! - query.x[m.q]!;
    const qy = query.y[n.q]! - query.y[m.q]!;
    // Similarity transform design → query from two point pairs.
    const a = (qx * dx + qy * dy) / length;
    const b = (qy * dx - qx * dy) / length;
    const scale = Math.hypot(a, b);
    if (scale < 0.2 || scale > 5) continue;
    const tx = query.x[m.q]! - a * design.x[m.d]! + b * design.y[m.d]!;
    const ty = query.y[m.q]! - b * design.x[m.d]! - a * design.y[m.d]!;
    const limit = (tolerance * Math.max(1, Math.min(scale, 2))) ** 2;

    const used = new Set<number>();
    for (const match of matches) {
      const x = design.x[match.d]!;
      const y = design.y[match.d]!;
      const ex = a * x - b * y + tx - query.x[match.q]!;
      const ey = b * x + a * y + ty - query.y[match.q]!;
      if (ex * ex + ey * ey < limit) used.add(match.d);
    }
    if (used.size > best) best = used.size;
  }
  return best;
}

/** Correlation of two small normalised thumbnails: 1 = same picture, about 0 = unrelated. */
export function correlation(a: Int8Array, b: Int8Array): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}
