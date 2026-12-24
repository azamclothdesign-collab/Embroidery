"use client";

import { Camera, ImageUp, Loader2, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { isPicture } from "@/lib/pictures";
import type { Locale } from "@/lib/types";
import { usePictureSearch, type PictureSearchLabels } from "./usePictureSearch";

const ACCEPT = "image/*,.jfif,.bmp";

/** Camera button for a search box: take, choose, drop or paste a picture to find the same design. */
export function PictureSearch({ locale, labels, closeLabel, className, onFound }: { locale: Locale; labels: PictureSearchLabels; closeLabel: string; className?: string; onFound?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { search, searching } = usePictureSearch(locale, labels, () => {
    dialog.current?.close();
    onFound?.();
  });

  const start = (files: FileList | File[] | null) => {
    const picture = Array.from(files ?? []).find(isPicture);
    if (picture === undefined) return;
    if (dialog.current?.open === false) dialog.current.showModal();
    void search(picture);
  };

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const files = Array.from(event.clipboardData?.files ?? []).filter(isPicture);
    if (files.length === 0 || event.defaultPrevented) return;
    event.preventDefault();
    start(files);
  });

  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event);
    document.addEventListener("paste", listener);
    return () => document.removeEventListener("paste", listener);
  }, []);

  const pick = (label: string, Icon: typeof Camera, camera: boolean) => (
    <label
      className={cn(
        "btn btn-outline cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-saffron",
        camera && "[@media(pointer:fine)]:hidden",
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
      <input
        type="file"
        accept={ACCEPT}
        {...(camera ? { capture: "environment" as const } : {})}
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length > 0 && !files.some(isPicture)) toast.error(labels.unreadable);
          start(files);
        }}
      />
    </label>
  );

  return (
    <>
      <button type="button" className={cn("icon-btn shrink-0", className)} aria-label={labels.button} title={labels.button} onClick={() => dialog.current?.showModal()}>
        <Camera className="size-5" aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="picture-search-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          start(event.dataTransfer.files);
        }}
        className="m-auto w-[min(28rem,92vw)] rounded-[var(--radius-card)] bg-paper p-0 text-ink backdrop:bg-ink/50"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="picture-search-title" className="text-xl">{labels.title}</h2>
            <button type="button" className="icon-btn -me-2 -mt-2 shrink-0" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <p className="mt-1 text-sm text-ink-soft">{labels.text}</p>
          <div className="mt-5 min-h-24" aria-live="polite">
            {searching ? (
              <p className="flex items-center justify-center gap-3 py-7 font-semibold">
                <Loader2 className="size-5 animate-spin" aria-hidden />
                {labels.searching}
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  {pick(labels.take, Camera, true)}
                  {pick(labels.choose, ImageUp, false)}
                </div>
                <p className="mt-3 hidden text-center text-sm text-muted [@media(pointer:fine)]:block">{labels.paste}</p>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
