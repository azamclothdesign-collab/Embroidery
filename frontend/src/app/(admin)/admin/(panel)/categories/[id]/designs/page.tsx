import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { adminApi } from "@/features/admin/adminApi";
import { ListFilters, Pager, readAdminParams } from "@/features/admin/ListFilters";
import { ProductTable } from "@/features/admin/ProductTable";
import { EmptyState, PageHeader } from "@/features/admin/ui";
import { ApiError } from "@/lib/api.server";
import type { Category, ProductPage } from "@/lib/types";

export const metadata: Metadata = { title: "Category designs" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Only the designs of one category, each with its own Edit button. */
export default async function CategoryDesignsPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const category = await adminApi<Category>(`/v1/admin/categories/${id}`).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
  if (category === null) notFound();

  const { one, page, q } = readAdminParams(await searchParams);
  const status = ["draft", "published", "archived"].includes(one("status")) ? one("status") : "";
  const filters = { ...(status ? { status } : {}), ...(q ? { q } : {}) };
  const query = new URLSearchParams({ ...filters, category: category.slug, page: String(page), limit: "30", sort: "new" });
  const data = await adminApi<ProductPage>(`/v1/admin/products?${query.toString()}`);
  const base = `/admin/categories/${category.id}/designs`;
  const addHref = `/admin/products/new?categoryId=${category.id}`;

  return (
    <>
      <Link href={`/admin/categories/${category.id}`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> {category.name.en}
      </Link>
      <PageHeader
        title={`Designs in ${category.name.en}`}
        description={`${data.total} design${data.total === 1 ? "" : "s"} · click any row to edit`}
        actions={
          <Link href={addHref} className="btn btn-primary">
            <Plus className="size-4" aria-hidden /> Add design
          </Link>
        }
      />
      <ListFilters
        action={base}
        q={q}
        tabParam="status"
        activeTab={status}
        placeholder="Search name or slug"
        tabs={[
          { value: "", label: "All" },
          { value: "published", label: "Published" },
          { value: "draft", label: "Drafts" },
          { value: "archived", label: "Archived" },
        ]}
      />
      {data.items.length === 0 ? (
        Object.keys(filters).length > 0 ? (
          <EmptyState title="No designs match this filter" action={<Link href={base} className="btn btn-outline">Show all designs</Link>} />
        ) : (
          <EmptyState title="No designs in this category yet" action={<Link href={addHref} className="btn btn-primary">Add a design</Link>} />
        )
      ) : (
        <ProductTable products={data.items} editText />
      )}
      <Pager page={data.page} pages={data.pages} href={(p) => `${base}?${new URLSearchParams({ ...filters, page: String(p) }).toString()}`} />
    </>
  );
}
