import Link from "next/link";
import { getPublicShop } from "@/lib/api";

export async function SiteFooter() {
  const { data: shop } = await getPublicShop();
  const instagram = process.env.NEXT_PUBLIC_INSTAGRAM_URL;
  const facebook = process.env.NEXT_PUBLIC_FACEBOOK_URL;
  const displayName=shop?.name?.trim()||"S.P Jwellers";

  return <footer className="footer">
    <div className="footer-grid">
      <div className="footer-brand-column">
        <Link className="footer-brand" href="/">{displayName}</Link>
        <p>Thoughtful jewellery, transparent product details, and a direct connection to the shop.</p>
        {shop?.address&&<p>{shop.address}</p>}
        {shop?.director&&<p>Director: {shop.director}</p>}
        {shop?.phone&&<a href={`tel:${shop.phone.replace(/\D/g,"")}`}>Call {shop.phone}</a>}
        {shop?.whatsappNumber&&<a href={`https://wa.me/${shop.whatsappNumber}`} target="_blank" rel="noopener noreferrer">WhatsApp the shop</a>}
      </div>
      <div><h5>Customer service</h5><Link href="/contact">Contact us</Link><Link href="/custom-order">Custom jewellery enquiry</Link><Link href="/track-order">Track an order</Link><Link href="/faq">FAQs</Link><Link href="/shipping">Shipping information</Link><Link href="/refund-policy">Returns and refunds</Link></div>
      <div><h5>About the brand</h5><Link href="/about">Our story</Link><Link href="/collections">Our collections</Link><Link href="/stores">Store locator</Link><Link href="/catalogue">Shop jewellery</Link></div>
      <div><h5>Information</h5><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/rates">Pricing and rates</Link><Link href="/checkout">Payment information</Link>
        {(instagram||facebook)&&<div className="footer-socials"><h5>Follow</h5>{instagram&&<a href={instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}{facebook&&<a href={facebook} target="_blank" rel="noopener noreferrer">Facebook</a>}</div>}
      </div>
    </div>
    <div className="copyright"><span>© {new Date().getFullYear()} {displayName}</span><span>Product prices, availability and delivery are confirmed by the shop.</span></div>
  </footer>;
}
