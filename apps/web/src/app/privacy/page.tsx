import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export default function PrivacyPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">Privacy</span></nav>
    <div className="eyebrow">Your information</div><h1 className="page-title">Privacy information</h1>
    <div className="policy-card"><h2>How information is used on this site</h2><p>Contact details submitted through the enquiry form are sent to the shop so it can respond. Customer details in a WhatsApp request are shared only after consent and are reviewed and sent by the customer through WhatsApp.</p><p>Marketing subscriptions, retention periods and legal disclosures have not been configured. This draft requires shop-owner and legal review before production use.</p><Link className="text-link" href="/contact">Ask a privacy question</Link></div>
  </main></PublicShell>;
}
