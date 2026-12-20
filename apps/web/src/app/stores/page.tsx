import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { getPublicShop, getPublicStores } from "@/lib/api";

export const dynamic = "force-dynamic";

function formatHours(hours:Record<string,unknown>) {
  return Object.entries(hours).map(([day,value])=>`${day}: ${typeof value==="string"?value:JSON.stringify(value)}`).join("\n");
}

export default async function StoresPage() {
  const [stores,shop]=await Promise.all([getPublicStores(),getPublicShop()]);
  return <PublicShell><main className="section public-content-section">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Store locator</span></nav>
    <div className="eyebrow">Visit us</div><h1 className="page-title">Our stores</h1>
    {stores.error&&<p role="alert">Store locations are temporarily unavailable.</p>}
    {!stores.error&&stores.data.length===0&&<p>No store locations have been published yet.</p>}
    <div className="store-grid">{stores.data.map((store)=><article className="store-card" key={`${store.name}-${store.address}`}><span className="eyebrow">{shop.data?.name||"S.P Jwellers"}</span><h2>{store.name}</h2><p>{store.address}</p>{store.phone&&<p><a href={`tel:${store.phone.replace(/\D/g,"")}`}>{store.phone}</a></p>}{store.openingHours&&<details><summary>Opening hours</summary><pre>{formatHours(store.openingHours)}</pre></details>}{store.directionsUrl&&<a className="text-link" href={store.directionsUrl} target="_blank" rel="noopener noreferrer">Get directions</a>}</article>)}</div>
    {shop.data?.address&&<div className="store-contact-note"><strong>{shop.data.name||"S.P Jwellers"} address</strong><p>{shop.data.address}</p>{shop.data.director&&<p>Director: {shop.data.director}</p>}{shop.data.phone&&<a href={`tel:${shop.data.phone.replace(/\D/g,"")}`}>Call {shop.data.phone}</a>}</div>}
  </main></PublicShell>;
}
