import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { adminApi } from "@/features/admin/adminApi";
import { AdForm } from "@/features/admin/ads/AdForm";
import { PageHeader } from "@/features/admin/ui";
import type { Ad } from "@/lib/types";

export const metadata: Metadata = { title: "Ad" };

/** /admin/ads/new creates; /admin/ads/{uuid} edits. */
export default async function AdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ad = id === "new" ? null : (await adminApi<{ items: Ad[] }>("/v1/admin/ads")).items.find((item) => item.id === id);
  if (ad === undefined) notFound();
  return (
    <>
      <Link href="/admin/ads" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Ads
      </Link>
      <PageHeader title={ad === null ? "New ad" : ad.title} />
      <AdForm key={ad?.updatedAt ?? "new"} ad={ad} />
    </>
  );
}
