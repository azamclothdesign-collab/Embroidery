import path from "node:path";
import { setImmediate as yieldToOthers } from "node:timers/promises";
import { pool } from "../../platform/db.ts";
import { AppError, badRequest } from "../../platform/errors.ts";
import { dirs } from "../../platform/storage.ts";
import { agreeingPoints, correlation } from "./compare.ts";
import { FEATURE_VERSION, packFeatures, readFeatures, unpackFeatures, type Features } from "./features.ts";

/** Measured on 300 look-alike test designs: unrelated pictures agree on at most 12 points. */
const MIN_POINTS = 14;
const MIN_CORRELATION = 0.88;
const TOLERANCE_PX = 9;
const MAX_WAITING = 4;

export type Match = { slug: string; score: number };

const logError = (msg: string, extra: Record<string, unknown>, error: unknown) =>
  console.error(JSON.stringify({ level: "error", msg, ...extra, error: (error as Error).message }));

async function indexImage(productId: string, image: string): Promise<void> {
  const file = path.join(dirs.media, `${path.basename(image)}-800.webp`);
  const features = packFeatures(await readFeatures(file, "design"));
  // The picture may have been taken off the design while it was being read.
  await pool.query(
    `INSERT INTO product_image_index (product_id, image, version, features)
     SELECT p.id, $2, $3, $4 FROM products p WHERE p.id = $1 AND $2 = ANY(p.images)
     ON CONFLICT (product_id, image) DO UPDATE SET version = EXCLUDED.version, features = EXCLUDED.features, indexed_at = NOW()`,
    [productId, image, FEATURE_VERSION, features],
  );
}

/**
 * Brings the index up to date for one design, or for every design when no id is given
 * (at server start, which also covers all designs uploaded before this feature existed).
 * A picture that cannot be read is logged and skipped; the rest are still indexed.
 */
export async function syncImageIndex(productId: string | null = null): Promise<{ indexed: number; failed: number }> {
  await pool.query(
    `DELETE FROM product_image_index i USING products p
     WHERE p.id = i.product_id AND NOT (i.image = ANY(p.images)) AND ($1::uuid IS NULL OR p.id = $1)`,
    [productId],
  );
  const missing = await pool.query<{ id: string; image: string }>(
    `SELECT p.id, picture.image FROM products p CROSS JOIN LATERAL unnest(p.images) AS picture(image)
     LEFT JOIN product_image_index i ON i.product_id = p.id AND i.image = picture.image AND i.version = $2
     WHERE i.image IS NULL AND ($1::uuid IS NULL OR p.id = $1) ORDER BY p.published_at DESC NULLS LAST`,
    [productId, FEATURE_VERSION],
  );
  let failed = 0;
  for (const row of missing.rows) {
    try {
      await indexImage(row.id, row.image);
    } catch (error) {
      failed += 1;
      logError("design picture not indexed", { productId: row.id, image: row.image }, error);
    }
  }
  return { indexed: missing.rows.length - failed, failed };
}

/** Fire-and-forget after a save, so the admin never waits for indexing. */
export function indexInBackground(productId: string | null = null): void {
  syncImageIndex(productId).catch((error: unknown) => logError("picture index update failed", { productId }, error));
}

const cache = new Map<string, { stamp: number; features: Features }>();

/** Unpacked features stay in memory; only new or changed rows are read again. */
async function visibleDesigns(): Promise<Array<{ slug: string; features: Features }>> {
  const rows = await pool.query<{ product_id: string; image: string; slug: string; indexed_at: Date }>(
    `SELECT i.product_id, i.image, p.slug, i.indexed_at FROM product_image_index i
     JOIN products p ON p.id = i.product_id JOIN categories c ON c.id = p.category_id
     WHERE i.version = $1 AND p.status = 'published' AND c.is_visible AND i.image = ANY(p.images)`,
    [FEATURE_VERSION],
  );
  const keyOf = (row: { product_id: string; image: string }) => `${row.product_id}|${row.image}`;
  const stale = rows.rows.filter((row) => cache.get(keyOf(row))?.stamp !== row.indexed_at.getTime());
  for (let i = 0; i < stale.length; i += 200) {
    const part = stale.slice(i, i + 200);
    const loaded = await pool.query<{ product_id: string; image: string; indexed_at: Date; features: Buffer }>(
      `SELECT i.product_id, i.image, i.indexed_at, i.features FROM product_image_index i
       JOIN unnest($1::uuid[], $2::text[]) AS wanted(product_id, image) USING (product_id, image)`,
      [part.map((row) => row.product_id), part.map((row) => row.image)],
    );
    for (const row of loaded.rows) cache.set(keyOf(row), { stamp: row.indexed_at.getTime(), features: unpackFeatures(row.features) });
  }
  const live = new Set(rows.rows.map(keyOf));
  for (const key of cache.keys()) if (!live.has(key)) cache.delete(key);
  return rows.rows.flatMap((row) => {
    const entry = cache.get(keyOf(row));
    return entry === undefined ? [] : [{ slug: row.slug, features: entry.features }];
  });
}

async function compareWithAll(query: Features, limit: number): Promise<Match[]> {
  const best = new Map<string, number>();
  for (const design of await visibleDesigns()) {
    const points = agreeingPoints(query.points, design.features.points, TOLERANCE_PX);
    const likeness = correlation(query.thumb, design.features.thumb);
    if (points >= MIN_POINTS || likeness >= MIN_CORRELATION) {
      const score = points + Math.max(0, likeness - 0.8) * 300;
      best.set(design.slug, Math.max(score, best.get(design.slug) ?? 0));
    }
    // Comparing takes a few milliseconds per design; let other requests run in between.
    await yieldToOthers();
  }
  const ranked = [...best].map(([slug, score]) => ({ slug, score })).sort((a, b) => b.score - a.score);
  // When one design clearly is the picture, weak look-alikes would only be noise.
  const floor = (ranked[0]?.score ?? 0) * 0.2;
  return ranked.filter((match) => match.score >= floor).slice(0, limit);
}

let waiting = 0;
let queue: Promise<unknown> = Promise.resolve();

/** One comparison at a time keeps a small server responsive; extra visitors queue briefly, then get a clear "busy". */
export async function findByPicture(file: string, limit: number): Promise<Match[]> {
  if (waiting >= MAX_WAITING) {
    throw new AppError(503, "search_busy", "Picture search is busy. Please try again in a few seconds.", { retryAfterSeconds: 5 });
  }
  waiting += 1;
  const run = queue.then(async () => {
    const query = await readFeatures(file, "query").catch(() => {
      throw badRequest("invalid_image", "This picture could not be read. Try another one.");
    });
    return compareWithAll(query, limit);
  });
  queue = run.catch(() => undefined);
  try {
    return await run;
  } finally {
    waiting -= 1;
  }
}
