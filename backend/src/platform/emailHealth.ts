import { pool } from "./db.ts";

export type EmailHealth = { failing: boolean; error: string; subject: string; failedAt: string | null; sentAt: string | null };

/** Remembers the latest success and failure. Never throws: email tracking must not break an order or a message. */
export async function recordEmailResult(subject: string, error: string | null): Promise<void> {
  try {
    if (error === null) await pool.query(`UPDATE email_health SET last_sent_at = NOW()`);
    else await pool.query(`UPDATE email_health SET last_failed_at = NOW(), last_error = $1, last_subject = $2`, [error, subject.slice(0, 200)]);
  } catch (cause) {
    console.error(JSON.stringify({ level: "error", msg: "email result not recorded", error: (cause as Error).message }));
  }
}

export async function emailHealth(): Promise<EmailHealth> {
  const result = await pool.query<{ last_sent_at: Date | null; last_failed_at: Date | null; last_error: string; last_subject: string }>(
    `SELECT last_sent_at, last_failed_at, last_error, last_subject FROM email_health`,
  );
  const row = result.rows[0];
  if (row === undefined) throw new Error("Missing email_health row — run migrations");
  const failedAt = row.last_failed_at;
  return {
    failing: failedAt !== null && (row.last_sent_at === null || failedAt > row.last_sent_at),
    error: row.last_error,
    subject: row.last_subject,
    failedAt: failedAt?.toISOString() ?? null,
    sentAt: row.last_sent_at?.toISOString() ?? null,
  };
}
