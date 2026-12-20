import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function OrderConfirmationPage() {
  return <PublicShell><main className="section policy-page">
    <div className="eyebrow">Order status</div><h1 className="page-title">No order has been placed.</h1>
    <div className="service-unavailable"><p>An order confirmation is shown only after a real order and its payment have been verified. Online ordering is currently unavailable, and no payment has been taken.</p><Link className="primary-btn" href="/catalogue">Continue shopping</Link></div>
  </main></PublicShell>;
}
