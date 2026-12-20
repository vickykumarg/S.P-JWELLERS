import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { PublicShell } from "@/components/public-shell";
import { getPublicItems } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function WeddingCollectionPage() {
  const result=await getPublicItems({limit:24,sort:"newest"});
  return <PublicShell><main>
    <section className="wedding-collection-hero">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/collections">Collections</Link><span>/</span><span aria-current="page">Wedding edit</span></nav>
      <div className="eyebrow">A celebration edit</div><h1>Jewellery for your own kind of forever.</h1><p>Explore the pieces currently listed by the shop. This editorial page does not certify occasion suitability; confirm product details, availability and final pricing with the shop.</p>
      <Link className="primary-btn" href="/catalogue">Browse all jewellery</Link>
    </section>
    <section className="section">
      <div className="section-head"><div><div className="eyebrow">Current catalogue</div><h2>Considered for your celebration</h2></div></div>
      {result.error&&<p role="alert">The catalogue is temporarily unavailable.</p>}
      {!result.error&&result.data.length===0&&<div className="empty-state"><p>No pieces have been published yet.</p><Link className="text-link" href="/contact">Ask the shop</Link></div>}
      {!result.error&&result.data.length>0&&<div className="product-grid home-product-grid">{result.data.map((item)=><ProductCard item={item} key={item.id}/>)}</div>}
    </section>
  </main></PublicShell>;
}
