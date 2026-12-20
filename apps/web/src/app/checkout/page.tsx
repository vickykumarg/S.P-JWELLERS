import Link from "next/link";
import { getPublicShop } from "@/lib/api";
import { CheckoutPage } from "@/components/checkout-page";
import { PublicShell } from "@/components/public-shell";

export const dynamic = "force-dynamic";

export default async function CheckoutRoute() {
  const {data:shop}=await getPublicShop();
  return <PublicShell><main className="section commerce-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/cart">Your bag</Link><span>/</span><span aria-current="page">Guest checkout</span></nav>
    <div className="eyebrow">No account required</div><h1 className="page-title">Guest checkout</h1>
    <p className="checkout-intro">Prepare a request for the shop. This page does not create an order or accept payment.</p>
    <CheckoutPage whatsappNumber={shop?.whatsappNumber??null}/>
  </main></PublicShell>;
}
