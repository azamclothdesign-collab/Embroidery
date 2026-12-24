import { isUniqueViolation, pool, withTransaction, type Queryable } from "../../platform/db.ts";
import { AppError, badRequest, conflict, notFound } from "../../platform/errors.ts";

export type DesignFormat = { code: string; isBuiltin: boolean; productCount: number };

export async function listFormats(): Promise<DesignFormat[]> {
  const result = await pool.query<{ code: string; is_builtin: boolean; product_count: number }>(
    `SELECT f.code, f.is_builtin, (SELECT COUNT(*)::int FROM products p WHERE f.code = ANY(p.formats)) AS product_count
     FROM design_formats f ORDER BY f.is_builtin DESC, f.created_at, f.code`,
  );
  return result.rows.map((row) => ({ code: row.code, isBuiltin: row.is_builtin, productCount: row.product_count }));
}

/** Formats offered in the shop filter: the built-in ones plus any that a published design really has. */
export async function storefrontFormats(): Promise<string[]> {
  const result = await pool.query<{ code: string }>(
    `SELECT f.code FROM design_formats f
     WHERE f.is_builtin OR EXISTS (SELECT 1 FROM products p WHERE p.status = 'published' AND f.code = ANY(p.formats))
     ORDER BY f.is_builtin DESC, f.created_at, f.code`,
  );
  return result.rows.map((row) => row.code);
}

/** Locks the rows so a format cannot be removed while a design that uses it is being saved. */
export async function assertKnownFormats(codes: string[], db: Queryable): Promise<void> {
  if (codes.length === 0) return;
  const result = await db.query<{ code: string }>(`SELECT code FROM design_formats WHERE code = ANY($1::text[]) FOR SHARE`, [codes]);
  const known = new Set(result.rows.map((row) => row.code));
  const missing = codes.filter((code) => !known.has(code));
  if (missing.length > 0) {
    throw badRequest("format_unknown", `Format ${missing.join(", ")} was removed. Reload the page and save again.`, { formats: "Format no longer exists" });
  }
}

export async function addFormat(code: string): Promise<void> {
  try {
    await pool.query(`INSERT INTO design_formats (code) VALUES ($1)`, [code]);
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("format_exists", `${code} is already in the list`);
    throw error;
  }
}

async function lockEditable(code: string, db: Queryable): Promise<void> {
  const result = await db.query<{ is_builtin: boolean }>(`SELECT is_builtin FROM design_formats WHERE code = $1 FOR UPDATE`, [code]);
  const row = result.rows[0];
  if (row === undefined) throw notFound("Format");
  if (row.is_builtin) throw new AppError(403, "format_builtin", `${code} is a built-in format and cannot be changed`);
}

/** Renames the label everywhere it is used. */
export async function renameFormat(from: string, to: string): Promise<number> {
  try {
    return await withTransaction(async (db) => {
      await lockEditable(from, db);
      if (from === to) return 0;
      await db.query(`UPDATE design_formats SET code = $2 WHERE code = $1`, [from, to]);
      const changed = await db.query(`UPDATE products SET formats = array_replace(formats, $1, $2) WHERE $1 = ANY(formats)`, [from, to]);
      return changed.rowCount ?? 0;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict("format_exists", `${to} is already in the list`);
    throw error;
  }
}

/** A format that designs still use is only removed when the admin confirmed it. */
export async function removeFormat(code: string, confirmed: boolean): Promise<number> {
  return withTransaction(async (db) => {
    await lockEditable(code, db);
    const used = await db.query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM products WHERE $1 = ANY(formats)`, [code]);
    const count = used.rows[0]?.count ?? 0;
    if (count > 0 && !confirmed) {
      throw conflict("format_in_use", `${code} is used by ${count} design${count === 1 ? "" : "s"}`);
    }
    if (count > 0) await db.query(`UPDATE products SET formats = array_remove(formats, $1) WHERE $1 = ANY(formats)`, [code]);
    await db.query(`DELETE FROM design_formats WHERE code = $1`, [code]);
    return count;
  });
}
