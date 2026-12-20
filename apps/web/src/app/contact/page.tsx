import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { getPublicShop } from "@/lib/api";
import { ContactForm } from "./contact-form";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const {data:shop}=await getPublicShop();
  return <PublicShell><main className="section contact-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Contact</span></nav>
    <div className="contact-heading"><div className="eyebrow">We&apos;re here to help</div><h1 className="page-title">Contact the shop</h1><p>Send a message or use the verified contact details published by the shop.</p></div>
    <div className="contact-layout">
      <aside className="contact-details"><h2>Get in touch</h2>{shop?.phone?<p><span>Phone</span><a href={`tel:${shop.phone.replace(/\D/g,"")}`}>{shop.phone}</a></p>:<p>Business phone has not been published.</p>}{shop?.director&&<p><span>Director</span>{shop.director}</p>}{shop?.address&&<p><span>Address</span>{shop.address}</p>}{shop?.hours&&<p><span>Hours</span>{shop.hours}</p>}{shop?.whatsappNumber&&<a className="secondary-btn" href={`https://wa.me/${shop.whatsappNumber}`} target="_blank" rel="noopener noreferrer">Message on WhatsApp</a>}<Link className="text-link contact-custom-link" href="/custom-order">Enquire about a custom piece</Link></aside>
      <div><ContactForm/></div>
    </div>
  </main></PublicShell>;
}
