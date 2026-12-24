"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { shrinkToJpeg } from "@/lib/pictures";
import type { Locale } from "@/lib/types";

export type PictureSearchLabels = {
  button: string;
  title: string;
  text: string;
  take: string;
  choose: string;
  paste: string;
  searching: string;
  unreadable: string;
  busy: string;
  failed: string;
};

/** Big enough to recognise stitches, small enough to send quickly on mobile data. */
const MAX_SIDE = 1024;

export function usePictureSearch(locale: Locale, labels: PictureSearchLabels, onFound: () => void) {
  const router = useRouter();
  const [searching, setSearching] = useState(false);

  const search = async (picture: File) => {
    if (searching) return;
    setSearching(true);
    try {
      const small = await shrinkToJpeg(picture, MAX_SIDE).catch(() => null);
      if (small === null) return void toast.error(labels.unreadable);
      const form = new FormData();
      form.append("file", small, "picture.jpg");
      const response = await fetch(`/${locale}/search/picture`, { method: "POST", body: form });
      if (!response.ok) {
        toast.error(response.status === 429 || response.status === 503 ? labels.busy : response.status === 400 ? labels.unreadable : labels.failed);
        return;
      }
      const { slugs } = (await response.json()) as { slugs: string[] };
      onFound();
      router.push(`/${locale}/search?match=${slugs.length === 0 ? "none" : slugs.join(",")}`);
    } catch {
      toast.error(labels.failed);
    } finally {
      setSearching(false);
    }
  };

  return { search, searching };
}
