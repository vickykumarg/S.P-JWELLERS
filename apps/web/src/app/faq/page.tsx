import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

const questions=[
  {id:"pricing",question:"Are displayed prices final?",answer:"Prices may be indicative. Making charges, tax treatment, stone value and final availability are confirmed by the shop before any purchase."},
  {id:"availability",question:"How do I confirm availability?",answer:"Use the product enquiry form to prepare a WhatsApp request, or contact the shop. Opening WhatsApp does not place or confirm an order."},
  {id:"custom",question:"Can I ask about a custom jewellery piece?",answer:"Yes. Share the piece type, design, metal, size and other preferences on the custom enquiry page. The shop must confirm feasibility, pricing and timing; sending a WhatsApp enquiry does not place an order."},
  {id:"payment",question:"Can I pay online?",answer:"Online checkout is not enabled. The Pay now option remains disabled; no online payment is taken on this website."},
  {id:"delivery",question:"Do you deliver to my PIN code?",answer:"Delivery coverage, fees and timelines have not been published. Contact the shop to confirm whether delivery is available for your address."},
  {id:"returns",question:"What is the return or exchange policy?",answer:"The shop's final return and exchange terms have not been published. Please confirm the applicable policy before purchase."},
  {id:"rates",question:"Are metal rates live market rates?",answer:"Rates shown on the site are entered by the shop and are not live market data. Confirm the current rate and final quote directly with the shop."},
  {id:"account",question:"Do I need an account to browse?",answer:"No account is needed to browse, save items to a guest wishlist or build a local shopping bag. Online order placement is not yet available."},
];

export default function FaqPage() {
  return <PublicShell><main className="section policy-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span aria-current="page">FAQs</span></nav>
    <div className="eyebrow">A little clarity</div><h1 className="page-title">Frequently asked questions</h1>
    <p className="page-lead">Information based on the services currently available on this website. Contact the shop for current product and policy details.</p>
    <div className="faq-list">{questions.map((entry)=><details key={entry.id} id={entry.id}><summary>{entry.question}</summary><p>{entry.answer}</p></details>)}</div>
    <div className="policy-contact"><span>Still have a question?</span><Link className="text-link" href="/contact">Contact the shop</Link><Link className="text-link" href="/custom-order">Ask about a custom piece</Link></div>
  </main></PublicShell>;
}
