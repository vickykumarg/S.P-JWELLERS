import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { CatalogueGrid } from "./catalogue-grid";

export const dynamic = "force-dynamic";

export default async function Catalogue({searchParams}:{searchParams:Promise<{category?:string;q?:string;sort?:string}>}) {
  const {category,q,sort}=await searchParams;
  return (
    <PublicShell>
      <main>
        <section className="collection-intro section">
          <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Jewellery</span></nav>
          <div className="eyebrow">S.P Jwellers collection</div><h1>Jewellery to make your own.</h1>
          <p>Browse published pieces, compare product details and contact the shop to confirm current availability and final pricing.</p>
        </section>
        <section className="section catalogue-section"><CatalogueGrid initialCategory={category??""} initialSearch={q??""} initialSort={sort??"name"}/></section>
      </main>
    </PublicShell>
  );
}
