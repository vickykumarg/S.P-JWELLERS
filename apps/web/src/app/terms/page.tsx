import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function TermsPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Terms</span></nav>
    <div className="eyebrow">Website information</div><h1 className="page-title">Terms and conditions</h1>
    <div className="policy-card"><h2>Draft terms require review</h2><p>These terms require business and legal review before they can govern an online purchase. Product enquiries and WhatsApp requests are not accepted orders, and displayed prices and stock are subject to confirmation by the shop.</p><p>Online checkout is not enabled. Contact the shop for current sale terms.</p><Link className="text-link" href="/contact">Contact the shop</Link></div>
  </main></PublicShell>;
}
