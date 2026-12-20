import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function RefundPolicyPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Returns and refunds</span></nav>
    <div className="eyebrow">Customer information</div><h1 className="page-title">Cancellations, returns and refunds</h1>
    <div className="policy-card"><h2>Policy details are awaiting shop approval</h2><p>Return, exchange, cancellation and refund terms have not yet been published. Please ask the shop to confirm the applicable terms for your item before making a purchase.</p><p>No online order or payment is currently processed by this website.</p><Link className="text-link" href="/contact">Contact the shop</Link></div>
  </main></PublicShell>;
}
