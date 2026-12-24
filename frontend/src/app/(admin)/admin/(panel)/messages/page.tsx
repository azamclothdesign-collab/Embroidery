import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { adminApi } from "@/features/admin/adminApi";
import { MessageActions } from "@/features/admin/MessageActions";
import { EmptyState, PageHeader, shortDate } from "@/features/admin/ui";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Messages" };

type Message = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  is_read: boolean;
  created_at: string;
  /** null: received before this was tracked, "": emailed to you, otherwise why the email failed. */
  email_error: string | null;
};

export default async function MessagesPage() {
  const { items } = await adminApi<{ items: Message[] }>("/v1/admin/messages");
  return (
    <>
      <PageHeader
        title="Messages"
        description="From the contact form. Reply by email or WhatsApp, or delete any message."
      />
      {items.length === 0 ? (
        <EmptyState title="No messages yet" />
      ) : (
        <ul className="space-y-3">
          {items.map((m) => (
            <li
              key={m.id}
              className={cn(
                "card p-5",
                !m.is_read && "border-saffron/50 ring-1 ring-saffron/30",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {m.name}{" "}
                    {!m.is_read ? (
                      <span className="ms-2 rounded bg-saffron-strong px-1.5 py-0.5 text-[10px] text-white">
                        NEW
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-ink-soft">
                    <a className="link" href={`mailto:${m.email}`}>
                      {m.email}
                    </a>
                    {m.phone ? (
                      <>
                        {" · "}
                        <a className="link" href={`tel:${m.phone}`}>
                          {m.phone}
                        </a>
                      </>
                    ) : null}
                  </p>
                </div>
                <span className="text-xs text-muted">{shortDate(m.created_at)}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-ink-soft" dir="auto">
                {m.message}
              </p>
              {m.email_error !== null && m.email_error.length > 0 && (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-ink">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                  <span className="min-w-0 break-words">
                    <strong className="font-semibold text-danger">This message was saved here but not emailed to you.</strong> {m.email_error}
                  </span>
                </p>
              )}
              <MessageActions
                id={m.id}
                name={m.name}
                email={m.email}
                phone={m.phone}
                message={m.message}
                isRead={m.is_read}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
