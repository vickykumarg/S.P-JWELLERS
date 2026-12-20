import Link from "next/link";
import { CustomOrderForm } from "@/components/custom-order-form";
import { PublicShell } from "@/components/public-shell";
import { getPublicShop } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function CustomOrderPage() {
  const { data: shop } = await getPublicShop();

  return <PublicShell>
    <main className="section custom-order-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Custom jewellery enquiry</span></nav>
      <div className="custom-order-intro">
        <span className="eyebrow">A piece shaped around your idea</span>
        <h1 className="page-title">Enquire about custom jewellery.</h1>
        <p>Share your design, metal, size, budget and timing preferences. The shop will review your request and confirm feasibility, final pricing and availability directly.</p>
      </div>
      <CustomOrderForm whatsappNumber={shop?.whatsappNumber ?? null}/>
    </main>
  </PublicShell>;
}
