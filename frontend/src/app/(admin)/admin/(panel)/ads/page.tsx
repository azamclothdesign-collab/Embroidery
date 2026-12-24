import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { adminApi } from "@/features/admin/adminApi";
import { AdList } from "@/features/admin/ads/AdList";
import { EmptyState, PageHeader } from "@/features/admin/ui";
import type { Ad } from "@/lib/types";

export const metadata: Metadata = { title: "Ads" };

export default async function AdsPage() {
  const { items } = await adminApi<{ items: Ad[] }>("/v1/admin/ads");
  return (
    <>
      <PageHeader
        title="Ads"
        description="Shown one after another beside the home page. The box disappears when no ad is on."
        actions={
          <Link href="/admin/ads/new" className="btn btn-primary shrink-0 whitespace-nowrap">
            <Plus className="size-4" aria-hidden /> New ad
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState title="No ads yet" text="Add a picture and the page it should open." action={<Link href="/admin/ads/new" className="btn btn-primary">Add an ad</Link>} />
      ) : (
        <AdList key={items.map((ad) => `${ad.id}${ad.updatedAt}`).join()} initial={items} />
      )}
    </>
  );
}
