import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { getPublicCategories, getPublicItems } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const [categories,items]=await Promise.all([getPublicCategories(),getPublicItems({limit:100})]);
  return <PublicShell><main>
    <section className="collection-hero">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Collections</span></nav>
      <div className="eyebrow">S.P Jwellers</div><h1>Explore the collections.</h1><p>Browse the categories and pieces currently published by the shop. Product suitability and availability should be confirmed directly.</p>
    </section>
    <section className="section">
      <div className="section-head"><div><div className="eyebrow">Browse by category</div><h2>Find your starting point</h2></div></div>
      {categories.error&&<p role="alert">Collections are temporarily unavailable.</p>}
      <div className="collection-category-grid">{categories.data.map((category)=>{
        const item=items.data.find((entry)=>entry.category.slug===category.slug);
        return <Link className="collection-category-card" href={`/catalogue?category=${encodeURIComponent(category.slug)}`} key={category.slug}>
          {item?.images[0]?<img src={item.images[0].objectKey} alt={item.images[0].alt}/>:<div className="image-placeholder">S.P Jwellers</div>}
          <div><span className="eyebrow">Collection</span><h2>{category.name}</h2><span className="text-link">Browse pieces</span></div>
        </Link>;
      })}</div>
      <div className="wedding-collection-callout"><div><span className="eyebrow">Occasion edit</span><h2>Wedding jewellery inspiration</h2><p>Explore the current catalogue and ask the shop to confirm which pieces suit your occasion.</p></div><Link className="primary-btn" href="/collections/wedding">Explore the wedding edit</Link></div>
    </section>
  </main></PublicShell>;
}
