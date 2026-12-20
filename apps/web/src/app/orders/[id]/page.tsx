import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default async function OrderDetailsPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/track-order">Orders</Link><span>/</span><span aria-current="page">Details</span></nav>
    <div className="eyebrow">Order information</div><h1 className="page-title">Order details</h1>
    <div className="service-unavailable"><p>Public order lookup is not enabled, so order <strong>{id}</strong> cannot be verified here. Contact the shop for order details.</p><Link className="primary-btn" href="/contact">Contact the shop</Link></div>
  </main></PublicShell>;
}
