"use client";

import { ArrowDown, ArrowUp, GripVertical, Smartphone } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteAdAction, reorderAdsAction, saveAdAction } from "@/actions/ads";
import { cn } from "@/lib/cn";
import type { Ad } from "@/lib/types";
import { RowActions } from "../RowActions";

/** Order by dragging, or with the arrow buttons. */
export function AdList({ initial }: { initial: Ad[] }) {
  const router = useRouter();
  const [ads, setAds] = useState(initial);
  const [dragged, setDragged] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const move = (id: string, to: number) => {
    const ad = ads.find((item) => item.id === id);
    if (ad === undefined || to < 0 || to >= ads.length || ads[to] === ad) return;
    const next = ads.filter((item) => item !== ad);
    next.splice(to, 0, ad);
    const before = ads;
    setAds(next);
    startTransition(async () => {
      const result = await reorderAdsAction(next.map((item) => item.id));
      if (result.ok) return void toast.success("Order saved");
      setAds(before);
      toast.error(result.message);
    });
  };

  const toggle = (ad: Ad, isActive: boolean) =>
    startTransition(async () => {
      const { id, title, image, wideImage, linkUrl, seconds } = ad;
      const result = await saveAdAction(id, { title, image, wideImage, linkUrl, seconds, isActive });
      if (!result.ok) return void toast.error(result.message);
      setAds((list) => list.map((item) => (item.id === id ? { ...item, isActive } : item)));
      toast.success(isActive ? "Ad is on" : "Ad is off");
      router.refresh();
    });

  return (
    <ul className="space-y-3">
      {ads.map((ad, index) => (
        <li
          key={ad.id}
          draggable={ads.length > 1}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", ad.id);
            setDragged(ad.id);
          }}
          onDragEnd={() => setDragged(null)}
          onDragOver={(event) => dragged !== null && event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (dragged !== null) move(dragged, index);
            setDragged(null);
          }}
          className={cn("card flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:gap-4", dragged === ad.id && "opacity-50")}
        >
          {ads.length > 1 && <GripVertical className="hidden size-5 shrink-0 cursor-grab text-muted sm:block" aria-hidden />}
          <span className="relative h-20 w-10 shrink-0 overflow-hidden rounded-lg bg-sand">
            <Image src={ad.image} alt="" fill sizes="40px" draggable={false} className="object-cover" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{ad.title}</p>
            <p className="truncate text-sm text-ink-soft" dir="ltr">{ad.linkUrl === "" ? "No link" : ad.linkUrl}</p>
            <p className="mt-0.5 text-xs text-muted">Shown for {ad.seconds} seconds</p>
            {ad.wideImage === null && (
              <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-saffron-strong">
                <Smartphone className="size-3.5" aria-hidden /> Not shown on phones: add a wide picture
              </p>
            )}
          </div>
          <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
            <label className="me-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 accent-teal" checked={ad.isActive} disabled={pending} onChange={(event) => toggle(ad, event.target.checked)} aria-label={`Show ${ad.title}`} />
              {ad.isActive ? "On" : "Off"}
            </label>
            <button type="button" className="icon-btn disabled:opacity-30" disabled={pending || index === 0} aria-label={`Move ${ad.title} up`} onClick={() => move(ad.id, index - 1)}>
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" className="icon-btn disabled:opacity-30" disabled={pending || index === ads.length - 1} aria-label={`Move ${ad.title} down`} onClick={() => move(ad.id, index + 1)}>
              <ArrowDown className="size-4" aria-hidden />
            </button>
            <RowActions editHref={`/admin/ads/${ad.id}`} editLabel={`Edit ${ad.title}`} deleteLabel={`Delete ${ad.title}`} onDelete={() => deleteAdAction(ad.id)} successMessage="Ad deleted" />
          </div>
        </li>
      ))}
    </ul>
  );
}
