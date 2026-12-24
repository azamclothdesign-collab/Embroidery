"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Labels = { copy: string; copied: string; copyFailed: string; gmail: string };

/** The address opens a mail app when there is one; Gmail and Copy work when there is none. */
export function ContactEmail({ email, labels }: { email: string; labels: Labels }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error(labels.copyFailed);
    }
  };

  return (
    <li className="flex items-start gap-3">
      <Mail className="mt-1 size-5 shrink-0 text-teal" aria-hidden />
      <div className="min-w-0">
        <a href={`mailto:${email}`} className="link break-all" dir="ltr">{email}</a>
        <div className="mt-2 flex flex-wrap gap-2">
          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline px-4 text-sm"
          >
            {labels.gmail}
          </a>
          <button type="button" className="btn btn-outline px-4 text-sm" onClick={() => void copy()}>
            {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
