import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { getPublicShop } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const {data:shop,error}=await getPublicShop();
  const displayName=shop?.name?.trim()||"S.P Jwellers";
  return <PublicShell><main>
    <section className="about-hero"><div className="eyebrow">About the shop</div><h1>{displayName}</h1><p>{displayName} brings the current shop catalogue online, with product details and shop-entered rates where available. We aim to make it easier to explore pieces and ask the shop the right questions before deciding.</p>{shop?.director&&<p>Director: {shop.director}</p>}{error&&<p role="status">Shop information is still being configured.</p>}<Link className="primary-btn" href="/catalogue">Explore the catalogue</Link></section>
    <section className="section story-section">
      <div><div className="eyebrow">Our approach</div><h2>Clear details. Personal conversations.</h2><p>Jewellery choices are personal. This website shares the product information currently provided by the shop, while the shop remains the source for final pricing, availability, delivery arrangements and policy terms.</p><Link className="text-link" href="/contact">Talk to the shop</Link></div>
      <div className="story-values"><article><strong>Browse openly</strong><p>Explore published products by category, metal and purity.</p></article><article><strong>Ask before deciding</strong><p>Use the contact page or WhatsApp order request to confirm details.</p></article><article><strong>Know what is indicative</strong><p>Rates and displayed prices are identified as shop-entered or indicative where applicable.</p></article></div>
    </section>
  </main></PublicShell>;
}
