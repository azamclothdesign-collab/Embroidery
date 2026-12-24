"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/mediaLoader";
import type { Ad } from "@/lib/types";
import { useAdRotation } from "./useAdRotation";

export type AdLabels = { title: string; pause: string; play: string };

/** One picture at a time; the following one is already loaded underneath so the change never flashes. */
export function AdRotator({ ads, wide, labels }: { ads: Ad[]; wide: boolean; labels: AdLabels }) {
  const { current, next, paused, togglePause, hold } = useAdRotation(ads);

  return (
    <div
      className="relative size-full overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper"
      onPointerEnter={(event) => event.pointerType === "mouse" && hold(true)}
      onPointerLeave={() => hold(false)}
      onFocus={() => hold(true)}
      onBlur={() => hold(false)}
    >
      {ads.map((ad, index) => {
        if (index !== current && index !== next) return null;
        const shown = index === current;
        const src = wide ? ad.wideImage : ad.image;
        if (src === null) return null;
        const picture = (
          // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP from the backend
          <img
            src={mediaUrl(src, 800)}
            srcSet={`${mediaUrl(src, 400)} 400w, ${mediaUrl(src, 800)} 800w${wide ? `, ${mediaUrl(src, 1600)} 1600w` : ""}`}
            sizes={wide ? "(min-width: 768px) 768px, 100vw" : "288px"}
            alt={ad.title}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        );
        const className = cn("absolute inset-0 block transition-opacity duration-500", shown ? "z-10 opacity-100" : "pointer-events-none opacity-0");
        const hidden = shown ? {} : { "aria-hidden": true, tabIndex: -1 };
        if (ad.linkUrl === "") return <div key={ad.id} className={className} aria-hidden={!shown}>{picture}</div>;
        return ad.linkUrl.startsWith("/") ? (
          <Link key={ad.id} href={ad.linkUrl} className={className} {...hidden}>{picture}</Link>
        ) : (
          <a key={ad.id} href={ad.linkUrl} target="_blank" rel="noopener noreferrer" className={className} {...hidden}>{picture}</a>
        );
      })}
      {ads.length > 1 && (
        <button
          type="button"
          onClick={togglePause}
          aria-label={paused ? labels.play : labels.pause}
          title={paused ? labels.play : labels.pause}
          className="absolute end-2 bottom-2 z-20 flex size-8 items-center justify-center rounded-full border border-line bg-paper text-ink hover:bg-sand"
        >
          {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
        </button>
      )}
    </div>
  );
}
