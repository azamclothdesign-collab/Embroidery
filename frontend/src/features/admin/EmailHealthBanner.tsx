import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { shortDate } from "./ui";

export type EmailHealth = { failing: boolean; error: string; subject: string; failedAt: string | null; sentAt: string | null };

/** Shown on every admin page while the last email the store tried to send has failed. */
export function EmailHealthBanner({ health }: { health: EmailHealth }) {
  if (!health.failing) return null;
  return (
    <div role="alert" className="mb-6 flex flex-col gap-3 rounded-[var(--radius-card)] border border-danger/25 bg-danger-soft p-4 sm:flex-row sm:items-center">
      <AlertTriangle className="size-6 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-danger">Emails are not being sent</p>
        <p className="mt-0.5 text-sm break-words text-ink">{health.error}</p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {health.subject.length > 0 && `Last failed email: “${health.subject}”`}
          {health.failedAt !== null && ` · ${shortDate(health.failedAt)}`}
          {health.sentAt !== null && ` · last sent ${shortDate(health.sentAt)}`}
        </p>
      </div>
      <Link href="/admin/settings#email" className="btn btn-outline shrink-0">Check email settings</Link>
    </div>
  );
}
