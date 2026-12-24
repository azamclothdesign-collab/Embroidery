import { z } from "zod";
import { pool, withTransaction } from "../../platform/db.ts";
import { badRequest, notFound } from "../../platform/errors.ts";
import { removeMediaBase } from "../catalog/products.repo.ts";

const mediaPath = z.string().regex(/^\/media\/[a-f0-9-]{36}$/, "Add a picture");

/** Empty, a page on this site ("/en/categories"), or a full http(s) address. Blocks javascript: and "//host". */
const linkUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || /^\/(?![/\\])/.test(value) || (/^https?:\/\//i.test(value) && URL.canParse(value)), "Start with https:// or /");

export const adInput = z.object({
  title: z.string().trim().min(1, "Required").max(120),
  image: mediaPath,
  wideImage: mediaPath.nullable(),
  linkUrl,
  seconds: z.number().int().min(2, "At least 2 seconds").max(60, "At most 60 seconds"),
  isActive: z.boolean(),
});
export type AdInput = z.infer<typeof adInput>;
export type Ad = AdInput & { id: string; updatedAt: string };

const MAX_ADS = 30;

type Row = {
  id: string; title: string; image: string; wide_image: string | null; link_url: string;
  seconds: number; is_active: boolean; updated_at: Date;
};

const toAd = (row: Row): Ad => ({
  id: row.id, title: row.title, image: row.image, wideImage: row.wide_image, linkUrl: row.link_url,
  seconds: row.seconds, isActive: row.is_active, updatedAt: row.updated_at.toISOString(),
});

export async function listAds(options: { activeOnly: boolean }): Promise<Ad[]> {
  const result = await pool.query<Row>(
    `SELECT * FROM ads ${options.activeOnly ? "WHERE is_active" : ""} ORDER BY sort_order, created_at, id`,
  );
  return result.rows.map(toAd);
}

export async function createAd(input: AdInput): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO ads (title, image, wide_image, link_url, seconds, is_active, sort_order)
     SELECT $1, $2, $3, $4, $5, $6, COALESCE(MAX(sort_order), 0) + 1 FROM ads HAVING COUNT(*) < $7
     RETURNING id`,
    [input.title, input.image, input.wideImage, input.linkUrl, input.seconds, input.isActive, MAX_ADS],
  );
  const row = result.rows[0];
  if (row === undefined) throw badRequest("too_many_ads", `You can keep up to ${MAX_ADS} ads. Delete an old one first.`);
  return row.id;
}

export async function updateAd(id: string, input: AdInput): Promise<void> {
  const before = await withTransaction(async (db) => {
    const current = await db.query<Row>(`SELECT * FROM ads WHERE id = $1 FOR UPDATE`, [id]);
    const row = current.rows[0];
    if (row === undefined) throw notFound("Ad");
    await db.query(
      `UPDATE ads SET title = $2, image = $3, wide_image = $4, link_url = $5, seconds = $6, is_active = $7 WHERE id = $1`,
      [id, input.title, input.image, input.wideImage, input.linkUrl, input.seconds, input.isActive],
    );
    return row;
  });
  const kept = new Set([input.image, input.wideImage]);
  for (const old of [before.image, before.wide_image]) if (!kept.has(old)) await removeMediaBase(old);
}

export async function deleteAd(id: string): Promise<void> {
  const result = await pool.query<Row>(`DELETE FROM ads WHERE id = $1 RETURNING *`, [id]);
  const row = result.rows[0];
  if (row === undefined) throw notFound("Ad");
  await removeMediaBase(row.image);
  await removeMediaBase(row.wide_image);
}

export async function reorderAds(ids: string[]): Promise<void> {
  await pool.query(
    `UPDATE ads SET sort_order = o.position FROM unnest($1::uuid[]) WITH ORDINALITY AS o(id, position) WHERE ads.id = o.id`,
    [ids],
  );
}
