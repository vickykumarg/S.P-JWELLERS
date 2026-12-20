import Link from "next/link";
import { CartPage } from "@/components/cart-page";
import { PublicShell } from "@/components/public-shell";

export default function CartRoute() {
  return <PublicShell><main className="section commerce-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Your bag</span></nav>
    <div className="eyebrow">Guest shopping</div><h1 className="page-title">Your bag</h1>
    <CartPage/>
  </main></PublicShell>;
}
