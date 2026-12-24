import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, Layers, Maximize2, Sparkles } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { Markdown } from "@/components/Markdown";
import { AddToCartButton } from "@/features/cart/AddToCartButton";
import { Gallery } from "@/features/store/components/Gallery";
import { Price } from "@/features/store/components/Price";
import { ProductGrid } from "@/features/store/components/ProductCard";
import { Breadcrumbs } from "@/features/store/components/Sections";
import { getProduct, getStorefront } from "@/features/store/data";
import { getDictionary, isLocale } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";
import { breadcrumbJsonLd, buildMetadata, productJsonLd } from "@/lib/seo";
import { pick } from "@/lib/types";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const [data, storefront] = await Promise.all([getProduct(slug), getStorefront()]);
  if (data === null) return {};
  const { product } = data;
  const name = pick(product.name, locale);
  const price = formatPrice(product.salePriceMinor ?? product.priceMinor, locale);
  return buildMetadata({
    locale,
    path: `/d/${product.slug}`,
    title: pick(product.seoTitle, locale) || `${name} — ${pick(product.category.name, locale)}`,
    description:
      pick(product.seoDescription, locale) ||
      (locale === "ur"
        ? `${name} مشین ایمبرائیڈری ڈیزائن (${product.formats.join("، ")})۔ قیمت ${price}، ادائیگی کے بعد فوری ZIP ڈاؤن لوڈ۔`
        : `${name} machine embroidery design in ${product.formats.join(", ")}. ${price}, instant ZIP download after payment.`),
    image: product.images[0] ?? null,
    storefront,
  });
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const data = await getProduct(slug);
  if (data === null) notFound();
  const { product, related } = data;
  const t = getDictionary(locale);
  const name = pick(product.name, locale);
  const categoryName = pick(product.category.name, locale);
  const description = pick(product.description, locale);
  const cartItem = { slug: product.slug, name, image: product.images[0] ?? null, priceMinor: product.priceMinor, salePriceMinor: product.salePriceMinor };
  const specs = [
    { icon: Layers, label: t.product.formats, value: product.formats.join(" · ") },
    ...(product.hoopSize ? [{ icon: Maximize2, label: t.product.hoop, value: product.hoopSize }] : []),
    ...(product.stitchCount > 0 ? [{ icon: Sparkles, label: t.product.stitches, value: product.stitchCount.toLocaleString("en-US") }] : []),
    { icon: Download, label: t.product.delivery, value: t.product.deliveryValue },
  ];

  return (
    <div className="container-page w-full min-w-0 max-w-full overflow-x-clip py-6 sm:py-12">
      <Breadcrumbs
        items={[
          { href: `/${locale}`, label: t.common.breadcrumbHome },
          { href: `/${locale}/c/${product.category.slug}`, label: categoryName },
          { label: name },
        ]}
      />

      <div className="mt-5 grid w-full min-w-0 max-w-full grid-cols-1 gap-7 lg:mt-6 lg:grid-cols-2 lg:gap-14">
        <div className="w-full min-w-0 max-w-full">
          <Gallery images={product.images} alt={name} emptyLabel={t.product.noImage} labels={{ ...t.gallery, close: t.nav.close }} />
        </div>

        <div className="w-full min-w-0 max-w-full lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow break-words">{categoryName}</p>
          <h1 className="mt-2 break-words text-[1.75rem] leading-tight sm:text-[2.6rem]">{name}</h1>
          <div className="mt-4">
            <Price priceMinor={product.priceMinor} salePriceMinor={product.salePriceMinor} locale={locale} size="lg" saveLabel={t.product.save} />
          </div>

          <div className="mt-6 w-full min-w-0 max-w-full">
            <AddToCartButton
              item={cartItem}
              variant="full"
              checkoutHref={`/${locale}/checkout`}
              labels={{ add: t.product.addToCart, added: t.product.added, inCart: t.product.inCart, buyNow: t.product.buyNow }}
            />
          </div>

          <dl className="mt-8 w-full min-w-0 max-w-full divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-paper">
            {specs.map(({ icon: Icon, label, value }) => (
              <div key={label} className="grid min-w-0 grid-cols-[1.25rem_5.5rem_minmax(0,1fr)] items-start gap-x-2.5 px-3 py-3.5 sm:flex sm:items-center sm:gap-4 sm:px-5">
                <Icon className="mt-0.5 size-5 shrink-0 text-teal sm:mt-0" aria-hidden />
                <dt className="text-sm text-muted sm:w-28 sm:shrink-0">{label}</dt>
                <dd className="min-w-0 break-words font-semibold [overflow-wrap:anywhere]" dir="auto">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 w-full min-w-0 max-w-full">
            <h2 className="text-lg">{t.product.whatYouGet}</h2>
            <ul className="mt-3 space-y-2">
              {t.product.whatYouGetItems.map((item) => (
                <li key={item} className="flex min-w-0 items-start gap-2.5 text-ink-soft">
                  <CheckCircle2 className="mt-1 size-4 shrink-0 text-success" aria-hidden />
                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {description.length > 0 && <Markdown source={description} className="prose-cms mt-8 w-full min-w-0 max-w-full" />}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16 w-full min-w-0 max-w-full sm:mt-20" aria-labelledby="related-title">
          <h2 id="related-title" data-reveal className="section-title mb-8">
            {t.product.related}
          </h2>
          <ProductGrid products={related} locale={locale} t={t} />
        </section>
      )}

      <JsonLd
        data={[
          productJsonLd(product, locale),
          breadcrumbJsonLd([
            { name: t.common.breadcrumbHome, path: `/${locale}` },
            { name: categoryName, path: `/${locale}/c/${product.category.slug}` },
            { name, path: `/${locale}/d/${product.slug}` },
          ]),
        ]}
      />
    </div>
  );
}
