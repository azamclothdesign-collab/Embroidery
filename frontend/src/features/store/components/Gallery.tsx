"use client";

import { ImageOff, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/mediaLoader";
import { Lightbox, type LightboxLabels } from "./Lightbox";

/**
 * Product gallery. Natural aspect, hard max-width so tall/wide embroidery
 * files cannot expand the page past the phone viewport.
 */
export function Gallery({ images, alt, emptyLabel, labels }: { images: string[]; alt: string; emptyLabel: string; labels: LightboxLabels }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const current = images[active] ?? null;

  if (current === null) {
    return (
      <div className="flex min-h-52 w-full max-w-full flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] bg-sand text-muted sm:min-h-64">
        <ImageOff className="size-8" aria-hidden />
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-full min-w-0 flex-col gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${labels.open}: ${alt}`}
        className="group relative block w-full max-w-full min-w-0 cursor-zoom-in overflow-hidden rounded-[var(--radius-card)] bg-sand"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP; natural aspect avoids clip */}
        <img
          key={current}
          src={mediaUrl(current, 800)}
          alt={images.length > 1 ? `${alt} — ${active + 1}/${images.length}` : alt}
          decoding="async"
          fetchPriority={active === 0 ? "high" : "auto"}
          className="mx-auto block h-auto max-h-[min(70vh,720px)] w-full max-w-full object-contain object-center"
          sizes="(min-width: 1024px) 50vw, 100vw"
          srcSet={`${mediaUrl(current, 400)} 400w, ${mediaUrl(current, 800)} 800w, ${mediaUrl(current, 1600)} 1600w`}
        />
        <span className="absolute end-3 bottom-3 flex size-11 items-center justify-center rounded-full border border-line bg-paper text-ink transition group-hover:bg-ink group-hover:text-white">
          <Plus className="size-5" aria-hidden />
        </span>
      </button>
      {images.length > 1 && (
        <ul className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((image, index) => (
            <li key={image} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`${alt} ${index + 1}`}
                aria-pressed={index === active}
                className={cn(
                  "relative size-16 overflow-hidden rounded-xl border-2 bg-sand transition sm:size-20",
                  index === active ? "border-ink" : "border-transparent opacity-75 hover:opacity-100",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mediaUrl(image, 400)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full max-w-full object-contain object-center"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <Lightbox images={images} index={active} alt={alt} labels={labels} onIndex={setActive} onClose={() => setOpen(false)} />}
    </div>
  );
}
