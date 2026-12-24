"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveAdAction } from "@/actions/ads";
import type { Ad } from "@/lib/types";
import { TextField, Toggle } from "../fields";
import { ImagesField } from "../pictures/ImagesField";
import { Panel } from "../ui";

export function AdForm({ ad }: { ad: Ad | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState({
    title: ad?.title ?? "",
    image: ad?.image ?? "",
    wideImage: ad?.wideImage ?? "",
    linkUrl: ad?.linkUrl ?? "",
    seconds: String(ad?.seconds ?? 5),
    isActive: ad?.isActive ?? true,
  });
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((current) => ({ ...current, [key]: value }));

  const save = () => {
    const seconds = Number(v.seconds);
    const local: Record<string, string> = {};
    if (v.title.trim() === "") local.title = "Required";
    if (v.image === "") local.image = "Add the tall picture";
    if (!Number.isInteger(seconds) || seconds < 2 || seconds > 60) local.seconds = "Enter 2 to 60 seconds";
    setErrors(local);
    if (Object.keys(local).length > 0) return void toast.error("Please fix the highlighted fields");
    startTransition(async () => {
      const result = await saveAdAction(ad?.id ?? null, {
        title: v.title,
        image: v.image,
        wideImage: v.wideImage === "" ? null : v.wideImage,
        linkUrl: v.linkUrl,
        seconds,
        isActive: v.isActive,
      });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        toast.error(result.message);
        return;
      }
      toast.success("Ad saved");
      router.push("/admin/ads");
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="grid gap-6 xl:grid-cols-[1fr_340px]"
    >
      <Panel title="Pictures" description="The crop box already has the right shape, so nothing is cut off on the home page.">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <ImagesField
              label="Tall picture *"
              max={1}
              ratio={1 / 2}
              value={v.image === "" ? [] : [v.image]}
              onChange={(images) => set("image", images[0] ?? "")}
              help="For the box on the left of the home page. Twice as tall as wide, for example 600 × 1200."
            />
            {errors.image !== undefined && <p className="field-error">{errors.image}</p>}
          </div>
          <div>
            <ImagesField
              label="Wide picture"
              max={1}
              ratio={3}
              value={v.wideImage === "" ? [] : [v.wideImage]}
              onChange={(images) => set("wideImage", images[0] ?? "")}
              help="For phones and smaller screens. Three times as wide as tall, for example 1500 × 500."
            />
            {v.wideImage === "" && <p className="mt-1.5 text-sm font-semibold text-saffron-strong">Not shown on phones until you add a wide picture.</p>}
          </div>
        </div>
      </Panel>

      <Panel title="Details" className="xl:self-start">
        <div className="space-y-4">
          <TextField id="ad-title" label="Name" required maxLength={120} value={v.title} error={errors.title} onChange={(x) => set("title", x)} help="Describes the ad for people who cannot see the picture." />
          <TextField id="ad-link" label="Opens when clicked" dir="ltr" placeholder="https:// or /en/categories" value={v.linkUrl} error={errors.linkUrl} onChange={(x) => set("linkUrl", x)} help="Leave empty for a picture without a link." />
          <TextField id="ad-seconds" label="Seconds shown" type="number" dir="ltr" value={v.seconds} error={errors.seconds} onChange={(x) => set("seconds", x)} help="Then the next ad appears." />
          <Toggle id="ad-active" label="Show this ad" checked={v.isActive} onChange={(x) => set("isActive", x)} />
          <button type="submit" className="btn btn-primary w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Save ad
          </button>
        </div>
      </Panel>
    </form>
  );
}
