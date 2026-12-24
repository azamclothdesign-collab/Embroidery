import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Search } from "lucide-react";
import { PictureSearch } from "@/features/pictureSearch/PictureSearch";
import { ProductListing } from "@/features/store/components/ProductListing";
import { ProductGrid } from "@/features/store/components/ProductCard";
import { getProducts, getStorefront, readListParams } from "@/features/store/data";
import { getDictionary, isLocale } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { whatsappUrl } from "@/lib/whatsapp";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  return buildMetadata({ locale, path: "/search", title: t.nav.search, description: t.nav.search, storefront: await getStorefront(), noindex: true });
}

/** ?match=slug,slug holds picture-search results (closest first); "none" means nothing matched. */
function readMatch(value: string | string[] | undefined): string[] | null {
  if (typeof value !== "string" || value === "") return null;
  return value.split(",").filter((slug) => slug !== "none" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)).slice(0, 12);
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const [raw, storefront] = await Promise.all([searchParams, getStorefront()]);
  const query = readListParams(raw, storefront.formats);
  const match = query.q ? null : readMatch(raw.match);
  const found = match === null || match.length === 0 ? [] : (await getProducts({ slugs: match })).items;
  const whatsapp = whatsappUrl(storefront.store.whatsapp, t.pictureSearch.askMessage);

  return (
    <div className="container-page py-10 sm:py-14">
      <form role="search" action={`/${locale}/search`} className="mb-8 flex max-w-xl gap-2">
        <label htmlFor="search-page-q" className="sr-only">
          {t.nav.search}
        </label>
        <div className="relative min-w-0 flex-1">
          <input id="search-page-q" name="q" type="search" defaultValue={query.q ?? ""} maxLength={80} placeholder={t.listing.searchPlaceholder} className="field pe-13" />
          <PictureSearch locale={locale} labels={t.pictureSearch} closeLabel={t.nav.close} className="absolute end-0.5 top-0.5" />
        </div>
        <button type="submit" className="btn btn-dark" aria-label={t.nav.search}>
          <Search className="size-5" aria-hidden />
        </button>
      </form>
      {match === null ? (
        <h1 className="mb-6 text-3xl sm:text-4xl">{query.q ? t.listing.searchTitle(query.q) : t.nav.search}</h1>
      ) : found.length > 0 ? (
        <>
          <h1 className="text-3xl sm:text-4xl">{t.pictureSearch.results}</h1>
          <p className="mt-2 mb-6 text-ink-soft">{t.pictureSearch.closest}</p>
          <ProductGrid products={found} locale={locale} t={t} priorityCount={4} />
        </>
      ) : (
        <div className="max-w-xl">
          <h1 className="text-3xl sm:text-4xl">{t.pictureSearch.none}</h1>
          <p className="mt-3 text-ink-soft">{whatsapp === null ? t.pictureSearch.noneTextNoWhatsapp : t.pictureSearch.noneText}</p>
          {whatsapp === null ? (
            <Link href={`/${locale}/contact`} className="btn btn-primary mt-5">{t.nav.contact}</Link>
          ) : (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-5">
              <MessageCircle className="size-4" aria-hidden />
              {t.contact.whatsapp}
            </a>
          )}
        </div>
      )}
      {query.q ? <ProductListing query={query} basePath={`/${locale}/search`} locale={locale} t={t} /> : null}
    </div>
  );
}
