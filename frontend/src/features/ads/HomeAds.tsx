"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Ad } from "@/lib/types";
import { AdRotator, type AdLabels } from "./AdRotator";

const never = () => () => undefined;

/**
 * Tall box in the empty space beside the page; it stays in place while scrolling.
 * Only from 1536 px, where that space is wide enough. It is placed in <body>
 * because the page-enter animation moves everything inside <main>.
 */
export function AdSideBox({ ads, labels }: { ads: Ad[]; labels: AdLabels }) {
  const mounted = useSyncExternalStore(never, () => true, () => false);
  if (!mounted || ads.length === 0) return null;
  return createPortal(
    <aside
      aria-label={labels.title}
      className="fixed start-5 top-[calc(50%+36px)] z-20 hidden aspect-[1/2] w-[min(18rem,calc((100vw-1240px)/2-1.75rem),calc((100dvh-9rem)/2))] -translate-y-1/2 min-[1536px]:block"
    >
      <AdRotator ads={ads} wide={false} labels={labels} />
    </aside>,
    document.body,
  );
}

/** The same ads as a banner on phones and smaller screens; needs a wide picture per ad. */
export function AdBanner({ ads, labels }: { ads: Ad[]; labels: AdLabels }) {
  const wide = ads.filter((ad) => ad.wideImage !== null);
  if (wide.length === 0) return null;
  return (
    <aside aria-label={labels.title} className="container-page pt-5 min-[1536px]:hidden">
      <div className="mx-auto aspect-[3/1] w-full max-w-3xl">
        <AdRotator ads={wide} wide labels={labels} />
      </div>
    </aside>
  );
}
