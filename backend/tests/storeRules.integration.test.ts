import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

/**
 * Runs against a real, throw-away PostgreSQL database that has all migrations:
 *   TEST_DATABASE_URL=postgres://… npm test
 * Skipped when TEST_DATABASE_URL is not set. Never point it at the live database.
 */
const url = process.env.TEST_DATABASE_URL;
const skip = url === undefined ? "TEST_DATABASE_URL is not set" : false;
const storage = await mkdtemp(path.join(tmpdir(), "emb-int-"));
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: url ?? "postgres://test:test@127.0.0.1:5432/test",
  SITE_URL: "https://shop.example.com",
  INTERNAL_API_KEY: "x".repeat(40),
  SETTINGS_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  DOWNLOAD_SIGNING_KEY: "y".repeat(40),
  STORAGE_DIR: storage,
});

const { pool } = await import("../src/platform/db.ts");
const { buildApp } = await import("../src/app.ts");
const { signedDownloadUrl } = await import("../src/features/downloads/downloads.ts");
const { customerView } = await import("../src/features/orders/orders.service.ts");
const { findOrder } = await import("../src/features/orders/orders.repo.ts");
const { markOrderPaid } = await import("../src/features/payments/markPaid.ts");
const { addFormat, removeFormat, renameFormat, assertKnownFormats } = await import("../src/features/catalog/formats.repo.ts");
const { adInput } = await import("../src/features/ads/ads.repo.ts");
const app = await buildApp();
app.log.level = "silent";

const zip = `${randomUUID()}.zip`;
before(async () => {
  if (url === undefined) return;
  const { ensureStorage } = await import("../src/platform/storage.ts");
  await ensureStorage();
  await writeFile(path.join(storage, "packages", zip), "zip-bytes");
});
after(async () => {
  await app.close();
  await pool.end();
});

/** days null = an order from before the time limit existed. */
async function newOrder(limit: number, days: number | null): Promise<{ id: string; lineId: string; number: string }> {
  const letters = "ABCDEFGHJKMNPQRSTVWXYZ0123456789";
  const number = `EMB-${[...randomBytes(10)].map((byte) => letters[byte % 32]).join("")}`;
  const order = await pool.query<{ id: string }>(
    `INSERT INTO orders (number, status, payment_method, customer_name, customer_email, customer_phone, locale, subtotal_minor,
       discount_minor, total_minor, idempotency_key, request_hash, client_ip, download_limit, download_days)
     VALUES ($1,'awaiting_verification','bank','Test','t@example.com','03001234567','en',100,0,100,$2,'h','127.0.0.1',$3,$4) RETURNING id`,
    [number, randomUUID(), limit, days],
  );
  const id = order.rows[0]!.id;
  const line = await pool.query<{ id: string }>(
    `INSERT INTO order_lines (order_id, product_slug, name_en, name_ur, price_minor, package_path, package_name)
     VALUES ($1,'x','X','',100,$2,'x.zip') RETURNING id`,
    [id, zip],
  );
  return { id, lineId: line.rows[0]!.id, number };
}

const pay = (orderId: string) =>
  markOrderPaid({ orderId, provider: "bank", txnId: null, amountMinor: null, source: "admin", payload: {} });

const download = (lineId: string, method: "GET" | "HEAD" = "GET") =>
  app.inject({ method, url: signedDownloadUrl(lineId).replace("https://shop.example.com", ""), headers: { "x-real-ip": randomUUID() } });

test("a new order gives exactly 3 downloads, even when requested at the same moment", { skip }, async () => {
  const order = await newOrder(3, 3);
  await pay(order.id);
  assert.equal((await download(order.lineId, "HEAD")).statusCode, 404, "a link preview must not count");
  const results = await Promise.all(Array.from({ length: 6 }, () => download(order.lineId)));
  assert.equal(results.filter((r) => r.statusCode === 200).length, 3);
  const refused = results.filter((r) => r.statusCode === 303);
  assert.equal(refused.length, 3);
  assert.equal(refused[0]?.headers.location, `https://shop.example.com/en/order/${order.number}`);
});

test("the 3 days start at payment and a fresh page link does not extend them", { skip }, async () => {
  const order = await newOrder(3, 3);
  assert.equal((await findOrder({ id: order.id })).downloadsExpireAt, null);
  const paid = await pay(order.id);
  const expires = Date.parse(paid.order.downloadsExpireAt ?? "");
  assert.ok(Math.abs(expires - Date.now() - 3 * 86_400_000) < 60_000);
  await pay(order.id);
  assert.equal((await findOrder({ id: order.id })).downloadsExpireAt, paid.order.downloadsExpireAt);

  await pool.query(`UPDATE orders SET downloads_expire_at = NOW() - INTERVAL '1 second' WHERE id = $1`, [order.id]);
  assert.equal((await download(order.lineId)).statusCode, 303);
  const view = await customerView(await findOrder({ id: order.id }));
  assert.equal(view.downloadsExpired, true);
  assert.equal(view.lines[0]?.downloadUrl, null);
});

test("orders from before the change keep their old limit and never expire", { skip }, async () => {
  const order = await newOrder(10, null);
  const paid = await pay(order.id);
  assert.equal(paid.order.downloadsExpireAt, null);
  for (let i = 0; i < 4; i += 1) assert.equal((await download(order.lineId)).statusCode, 200);
  const view = await customerView(await findOrder({ id: order.id }));
  assert.equal(view.downloadsExpired, false);
  assert.equal(view.lines[0]?.downloadsLeft, 6);
});

test("formats: rename and remove follow the designs that use them; built-in ones are protected", { skip }, async () => {
  const [from, to] = [`F${randomUUID().slice(0, 5)}`.toUpperCase(), `G${randomUUID().slice(0, 5)}`.toUpperCase()];
  const slug = `t-${randomUUID().slice(0, 8)}`;
  const category = await pool.query<{ id: string }>(`INSERT INTO categories (slug, name_en) VALUES ($1, 'T') RETURNING id`, [slug]);
  await addFormat(from);
  await pool.query(`INSERT INTO products (slug, category_id, name_en, price_minor, formats) VALUES ($1, $2, 'T', 100, $3)`, [slug, category.rows[0]?.id, ["DST", from]]);
  const formats = async () => (await pool.query<{ formats: string[] }>(`SELECT formats FROM products WHERE slug = $1`, [slug])).rows[0]?.formats;

  await assert.rejects(addFormat(from), { code: "format_exists" });
  assert.equal(await renameFormat(from, to), 1);
  assert.deepEqual(await formats(), ["DST", to]);
  await assert.rejects(removeFormat(to, false), { code: "format_in_use" });
  assert.deepEqual(await formats(), ["DST", to]);
  assert.equal(await removeFormat(to, true), 1);
  assert.deepEqual(await formats(), ["DST"]);
  await assert.rejects(assertKnownFormats([to], pool), { code: "format_unknown" });
  await assert.rejects(removeFormat("DST", true), { code: "format_builtin" });
  await assert.rejects(renameFormat("EMB", "ABC"), { code: "format_builtin" });
  await pool.query(`DELETE FROM products WHERE slug = $1`, [slug]);
  await pool.query(`DELETE FROM categories WHERE slug = $1`, [slug]);
});

test("a contact message is kept and shows why its email failed", { skip }, async () => {
  const message = `integration ${randomUUID()}`;
  const response = await app.inject({
    method: "POST", url: "/v1/contact",
    headers: { "x-internal-key": "x".repeat(40), "x-client-ip": randomUUID() },
    payload: { name: "Tester", email: "t@example.com", phone: "", message },
  });
  assert.equal(response.statusCode, 201);
  const row = await pool.query<{ email_error: string | null }>(`SELECT email_error FROM contact_messages WHERE message = $1`, [message]);
  assert.ok((row.rows[0]?.email_error ?? "").length > 0);
  await pool.query(`DELETE FROM contact_messages WHERE message = $1`, [message]);
});

test("ad links accept pages and web addresses only", () => {
  const ad = { title: "A", image: `/media/${randomUUID()}`, wideImage: null, seconds: 5, isActive: true };
  for (const linkUrl of ["", "/en/categories", "https://example.com/a?b=1"]) assert.equal(adInput.safeParse({ ...ad, linkUrl }).success, true, linkUrl);
  for (const linkUrl of ["javascript:alert(1)", "//evil.example", "/\\evil.example", "example.com"]) assert.equal(adInput.safeParse({ ...ad, linkUrl }).success, false, linkUrl);
  assert.equal(adInput.safeParse({ ...ad, linkUrl: "", seconds: 1 }).success, false);
});
