import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function ShippingPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Shipping</span></nav>
    <div className="eyebrow">Customer information</div><h1 className="page-title">Shipping information</h1>
    <div className="policy-card"><h2>Confirm delivery before placing a request</h2><p>Delivery coverage, fees, dispatch timelines and pickup terms have not been published by the shop. Online ordering is not available on this site.</p><p>Please contact the shop to confirm arrangements for a specific item and address.</p><Link className="text-link" href="/contact">Contact the shop</Link></div>
  </main></PublicShell>;
}
