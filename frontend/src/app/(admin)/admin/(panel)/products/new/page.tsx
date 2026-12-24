import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { adminApi } from "@/features/admin/adminApi";
import { ProductForm } from "@/features/admin/ProductForm";
import { EmptyState, PageHeader } from "@/features/admin/ui";
import { SITE_URL } from "@/lib/site";
import type { Category, DesignFormat } from "@/lib/types";

export const metadata: Metadata = { title: "New design" };

const UUID_RE = /^[0-9a-f-]{36}$/i;

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params.categoryId;
  const requested = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : undefined;
  const [{ items: categories }, { items: formats }] = await Promise.all([
    adminApi<{ items: Category[] }>("/v1/admin/categories"),
    adminApi<{ items: DesignFormat[] }>("/v1/admin/formats"),
  ]);
  const preselect =
    requested !== undefined && UUID_RE.test(requested) && categories.some((c) => c.id === requested) ? requested : undefined;

  return (
    <>
      <Link href="/admin/products" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Designs
      </Link>
      <PageHeader title="New design" />
      {categories.length === 0 ? (
        <EmptyState title="Create a category first" text="Every design belongs to a category." action={<Link href="/admin/categories" className="btn btn-primary">Add category</Link>} />
      ) : (
        <ProductForm
          product={null}
          categories={categories}
          formats={formats}
          siteUrl={SITE_URL}
          {...(preselect !== undefined ? { initialCategoryId: preselect } : {})}
        />
      )}
    </>
  );
}
