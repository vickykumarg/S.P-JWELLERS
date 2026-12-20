import Link from "next/link";
import { HeroCarousel } from "@/components/hero-carousel";
import { ProductCard } from "@/components/product-card";
import { PublicShell } from "@/components/public-shell";
import { getCurrentRates, getPublicCategories, getPublicItems, getPublicShop } from "@/lib/api";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [catalogue, arrivals, categories, rateBoard, shop] = await Promise.all([
    getPublicItems({ limit: 8 }),
    getPublicItems({ limit: 8, sort: "newest" }),
    getPublicCategories(),
    getCurrentRates(),
    getPublicShop(),
  ]);
  const featuredItems = catalogue.data.slice(0, 4);
  const featuredIds = new Set(featuredItems.map((item) => item.id));
  const newItems = arrivals.data.filter((item) => !featuredIds.has(item.id)).slice(0, 4);
  const categoryCards = categories.data.map((category) => ({
    ...category,
    item: catalogue.data.find((item) => item.category.slug === category.slug),
  }));
  const displayName = shop.data?.name?.trim() || "S.P Jwellers";

  return (
    <PublicShell>
      <main>
        <HeroCarousel/>
        <section className="rate-strip" aria-label="Current shop rates">
          {rateBoard.data.map((rate)=><div className="rate-item" key={`${rate.metal}-${rate.purity}`}><small>{rate.metal} {rate.purity}</small><strong>{formatPaise(rate.ratePaise)}</strong><small>/{rate.unit.toLowerCase()}</small></div>)}
          {rateBoard.error&&<div className="rate-item"><small>Rates unavailable</small></div>}
          {!rateBoard.error&&rateBoard.data.length===0&&<div className="rate-item"><small>No current rates published</small></div>}
        </section>
        <section className="trust-strip" aria-label="Shopping information">
          <div><span className="trust-mark">01</span><div><strong>Clear product details</strong><small>Weights and material are shown when published.</small></div></div>
          <div><span className="trust-mark">02</span><div><strong>Shop-entered rates</strong><small>Rates are not live market prices; confirm your quote.</small></div></div>
          <div><span className="trust-mark">03</span><div><strong>Direct shop support</strong><small>Ask about availability before placing a request.</small></div></div>
        </section>
        <section className="section">
          <div className="section-head"><div><div className="eyebrow">Browse by style</div><h2>Shop by category</h2></div><Link className="text-link" href="/catalogue">View all jewellery</Link></div>
          {categories.error&&<p role="status">Categories are temporarily unavailable.</p>}
          <div className="category-grid">
            {categoryCards.map(({name,slug,item})=><Link className="category-card" href={`/catalogue?category=${encodeURIComponent(slug)}`} key={slug}>
              {item?.images[0]?<img src={item.images[0].objectKey} alt={item.images[0].alt}/>:<div className="image-placeholder">Explore the collection</div>}
              <span>{name}</span>
            </Link>)}
            {!categories.error&&categoryCards.length===0&&<p>No categories have been published yet.</p>}
          </div>
        </section>
        <section className="section section-light">
          <div className="section-head"><div><div className="eyebrow">Selected pieces</div><h2>Featured jewellery</h2></div><Link className="text-link" href="/catalogue">Shop all</Link></div>
          {catalogue.error&&<p role="alert">The collection is temporarily unavailable. Please try again shortly.</p>}
          {!catalogue.error&&featuredItems.length>0&&<div className="product-grid">{featuredItems.map((item)=><ProductCard item={item} key={item.id}/>)}</div>}
          {!catalogue.error&&featuredItems.length===0&&<p className="empty-note">No jewellery is published yet. Please check back soon.</p>}
        </section>
        {newItems.length>0&&<section className="section">
          <div className="section-head"><div><div className="eyebrow">Recently added</div><h2>New arrivals</h2></div><Link className="text-link" href="/catalogue?sort=newest">Discover new pieces</Link></div>
          <div className="product-grid">{newItems.map((item)=><ProductCard item={item} key={item.id}/>)}</div>
        </section>}
        <section className="wedding-edit">
          <div className="wedding-edit-image"><img src="https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1300&q=85" alt="Jewellery arranged in warm light"/></div>
          <div className="wedding-edit-copy"><div className="eyebrow">A celebration edit</div><h2>Pieces for the moments that matter</h2><p>Explore the current catalogue for celebration inspiration. Product suitability, availability and final pricing should be confirmed with the shop.</p><Link className="primary-btn" href="/collections/wedding">Explore the wedding edit</Link></div>
        </section>
        <section className="custom-order-promo">
          <div><div className="eyebrow">Your idea, your details</div><h2>Looking for a custom piece?</h2><p>Share the design, metal, size, gemstone preferences and budget you have in mind. The shop can discuss what is possible with you.</p></div>
          <div className="custom-order-promo-actions"><Link className="primary-btn" href="/custom-order">Enquire about a custom piece</Link><Link className="text-link" href="/contact">Ask a general question</Link></div>
        </section>
        <section className="section story-section">
          <div><div className="eyebrow">The {displayName} point of view</div><h2>Jewellery is personal.</h2><p>{displayName} brings together pieces for milestones, celebrations and everyday wear. We share the product details and shop-entered rates available today, and invite you to contact the shop to confirm any detail before making a decision.</p><Link className="text-link" href="/about">Learn about our approach</Link></div>
          <div className="story-values"><article><strong>Details first</strong><p>Product descriptions, weights and materials are shown when provided by the shop.</p></article><article><strong>Transparent pricing</strong><p>Displayed prices and rates are identified as indicative where applicable.</p></article><article><strong>Human help</strong><p>Ask the shop to confirm availability, delivery and the final quote.</p></article></div>
        </section>
        <section className="faq-preview">
          <div><div className="eyebrow">Good to know</div><h2>Questions, answered.</h2><p>Find clear information about pricing, product availability and contacting the shop.</p><Link className="secondary-btn" href="/faq">Visit FAQs</Link></div>
          <div className="faq-preview-links"><Link href="/faq#pricing">Are displayed prices final?</Link><Link href="/faq#availability">How do I confirm availability?</Link><Link href="/faq#payment">Can I pay online?</Link></div>
        </section>
        <section className="verified-reviews-note"><div className="eyebrow">Customer voices</div><h2>Reviews you can trust</h2><p>Verified customer reviews are not published yet.</p></section>
      </main>
    </PublicShell>
  );
}
