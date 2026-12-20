import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { getCurrentRates } from "@/lib/api";
import { formatPaise } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function RatesPage() {
  const result = await getCurrentRates();
  return (
    <PublicShell><main>
      <section className="section public-content-section" style={{minHeight:620}}>
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Shop rates</span></nav>
        <div className="section-head"><div><div className="eyebrow">Shop rate board</div><h1 className="page-title">Published rates</h1></div></div>
        {result.error&&<p role="alert">Rates are temporarily unavailable. Please try again later.</p>}
        {!result.error&&result.data.length===0&&<p>No current rates have been published by the shop.</p>}
        {!result.error&&result.data.length>0&&<div className="admin-panel">
          <table className="admin-table"><thead><tr><th>Metal</th><th>Purity</th><th>Rate</th><th>Unit</th><th>Source</th><th>Effective</th></tr></thead><tbody>{result.data.map((rate)=><tr key={`${rate.metal}-${rate.purity}`}><td>{rate.metal}</td><td>{rate.purity}</td><td><strong>{formatPaise(rate.ratePaise)}</strong></td><td>per {rate.unit.toLowerCase()}</td><td>{rate.source}</td><td>{new Date(rate.effectiveAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td></tr>)}</tbody></table>
        </div>}
        <p style={{marginTop:20,color:"#77746c",lineHeight:1.7}}>Rates are manually entered by the shop and are not live market data. Final jewellery pricing is confirmed in store and may vary with making charges, stones, discounts and approved tax rules.</p>
      </section>
    </main></PublicShell>
  );
}
