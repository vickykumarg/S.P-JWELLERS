import { notFound } from "next/navigation";
import Link from "next/link";
import { getCurrentRates, getPublicItem, getPublicItems, getPublicShop } from "@/lib/api";
import { ProductCard } from "@/components/product-card";
import { ProductDetailContent, RecentlyViewed } from "@/components/product-detail-content";
import { PublicShell } from "@/components/public-shell";
import { PurchaseOptions } from "./purchase-options";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  const [productResult, shopResult, rateResult] = await Promise.all([
    getPublicItem(id),
    getPublicShop(),
    getCurrentRates(),
  ]);
  if (productResult.error) {
    return <main className="section"><Link className="brand" href="/">AURELIA <span>JEWELS</span></Link><p role="alert">Product details are temporarily unavailable. Please try again shortly.</p></main>;
  }
  const item = productResult.data;
  if (!item) notFound();

  const [relatedResult] = await Promise.all([
    getPublicItems({ category: item.category.slug, limit: 5, sort: "newest" }),
  ]);
  const relatedItems = relatedResult.data.filter((entry) => entry.id !== item.id).slice(0, 4);
  const rate = rateResult.data.find((entry) => entry.metal === item.metal && entry.purity === item.purity) ?? null;
  const shopName = shopResult.data?.name?.trim() || "Jewellery shop";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const productUrl = `${siteUrl}/product/${encodeURIComponent(item.slug)}`;

  return (
    <PublicShell>
      <main className="product-page">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href={`/catalogue?category=${encodeURIComponent(item.category.slug)}`}>{item.category.name}</Link><span>/</span><span aria-current="page">{item.name}</span></nav>
        <section className="product-detail-layout">
          <ProductDetailContent item={item}/>
        </section>
        <div className="product-page-purchase">
          <PurchaseOptions
            item={item}
            shopName={shopName}
            whatsappNumber={shopResult.data?.whatsappNumber ?? null}
            productUrl={productUrl}
            rate={rate?{ratePaise:rate.ratePaise,source:rate.source,effectiveAt:rate.effectiveAt}:null}
          />
          {rate&&<p className="product-rate-note">Shop-entered {rate.purity} rate effective {new Date(rate.effectiveAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}. Final price confirmation required.</p>}
          {!rateResult.error&&!rate&&<p className="product-rate-note">No current rate is published for this metal and purity.</p>}
        </div>
        {relatedItems.length>0&&<section className="section section-light">
          <div className="section-head"><div><div className="eyebrow">From the same category</div><h2>You may also like</h2></div><Link className="text-link" href={`/catalogue?category=${encodeURIComponent(item.category.slug)}`}>View all</Link></div>
          <div className="product-grid home-product-grid">{relatedItems.map((related)=><ProductCard item={related} key={related.id}/>)}</div>
        </section>}
        <RecentlyViewed currentItemId={item.id}/>
      </main>
    </PublicShell>
  );
}
