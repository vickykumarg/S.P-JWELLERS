import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { WishlistPage } from "@/components/wishlist-page";

export default function WishlistRoute() {
  return <PublicShell><main className="section commerce-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Wishlist</span></nav>
    <div className="eyebrow">Saved for later</div><h1 className="page-title">Your wishlist</h1>
    <WishlistPage/>
  </main></PublicShell>;
}
