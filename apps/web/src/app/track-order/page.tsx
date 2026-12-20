import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function TrackOrderPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Track an order</span></nav>
    <div className="eyebrow">Order support</div><h1 className="page-title">Track your order</h1>
    <div className="service-unavailable">
      <h2>Online order tracking is not available yet.</h2>
      <p>This site does not currently have a public order lookup service. No order has been placed from this page. Contact the shop directly for updates to an order arranged with the store.</p>
      <Link className="primary-btn" href="/contact">Contact the shop</Link>
    </div>
  </main></PublicShell>;
}
