"use client";

import { FormEvent, useState } from "react";
import type { PublicItem } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";

type RateSnapshot={ratePaise:string;source:string;effectiveAt:string}|null;

export function PurchaseOptions({
  item,
  shopName,
  whatsappNumber,
  productUrl,
  rate,
}:{
  item:PublicItem;
  shopName:string;
  whatsappNumber:string|null;
  productUrl:string;
  rate:RateSnapshot;
}) {
  const [error,setError]=useState("");
  const destination=(whatsappNumber??"").replace(/\D/g,"");

  function sendWhatsAppOrder(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");
    if(destination.length<8||destination.length>15){
      setError("The shop WhatsApp number is not configured. Please contact the shop directly.");
      return;
    }
    const form=new FormData(event.currentTarget);
    const name=String(form.get("name")).trim();
    const phone=String(form.get("phone")).trim();
    const normalizedPhone=phone.replace(/[ ()-]/g,"");
    const email=String(form.get("email")).trim();
    const quantity=Number(form.get("quantity"));
    const fulfilment=String(form.get("fulfilment"));
    const address=String(form.get("address")).trim();
    if(!Number.isInteger(quantity)||quantity<1||quantity>20){
      setError("Choose a quantity between 1 and 20.");
      return;
    }
    if(!/^\+?\d{8,15}$/.test(normalizedPhone)){
      setError("Enter a valid phone number with 8 to 15 digits.");
      return;
    }
    if(fulfilment==="DELIVERY"&&!address){
      setError("Enter a delivery address or choose store pickup.");
      return;
    }

    const unitPrice=item.displayPricePaise;
    const totalPrice=unitPrice===null?null:(BigInt(unitPrice)*BigInt(quantity)).toString();
    const message=[
      `Hello ${shopName}, I would like to place an order request. Please confirm availability and final price.`,
      "",
      "ITEM DETAILS",
      `Product: ${item.name}`,
      `SKU: ${item.sku}`,
      `Category: ${item.category.name}`,
      item.brand?`Brand: ${item.brand.name}`:null,
      `Product page: ${productUrl}`,
      item.images[0]?.objectKey.startsWith("http")?`Image: ${item.images[0].objectKey}`:null,
      item.description?`Description: ${item.description.slice(0,400)}`:null,
      `Metal: ${item.metal}; purity: ${item.purity}`,
      `Gross weight: ${item.grossWeight} g; net weight: ${item.netWeight} g; stone weight: ${item.stoneWeight} g`,
      item.stoneDetails?`Stone details: ${item.stoneDetails}`:null,
      `Quantity requested: ${quantity}`,
      `Displayed unit price: ${formatPaise(unitPrice)} (${item.priceType.toLowerCase()})`,
      totalPrice===null?null:`Displayed total: ${formatPaise(totalPrice)} (${item.priceType.toLowerCase()})`,
      `Availability shown on website: ${item.available?"in stock":"please confirm"}`,
      rate?`Shop rate snapshot: ${formatPaise(rate.ratePaise)} per gram; ${rate.source}; effective ${new Date(rate.effectiveAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}`:null,
      "",
      "CUSTOMER DETAILS",
      `Name: ${name}`,
      `Phone: ${phone}`,
      email?`Email: ${email}`:null,
      `Fulfilment requested: ${fulfilment==="DELIVERY"?"Delivery":"Store pickup"}`,
      fulfilment==="DELIVERY"?`Delivery address: ${address}`:null,
      "",
      "This is an order request only. Please confirm the final price, payment and fulfilment with me.",
    ].filter((line):line is string=>line!==null).join("\n");
    window.location.assign(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`);
  }

  return <section className="purchase-options" aria-labelledby="purchase-heading">
    <h2 id="purchase-heading">How would you like to order?</h2>
    <div className="checkout-option">
      <div><strong>Checkout · Pay now</strong><p>Online payment is not available yet. No payment will be taken on this page.</p></div>
      <button className="secondary-btn" type="button" disabled aria-describedby="checkout-unavailable">Pay now</button>
    </div>
    <p id="checkout-unavailable" className="purchase-help">Use WhatsApp to request this item. Online checkout will be enabled after payment processing and verification are configured.</p>
    <form onSubmit={sendWhatsAppOrder} className="purchase-form">
      <h3>Order request on WhatsApp</h3>
      <p className="purchase-help">Add your contact details. Review the prepared message in WhatsApp before sending it to the shop.</p>
      <div className="purchase-grid">
        <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="+91 98765 43210"/></label>
        <label>Email (optional)<input name="email" type="email" autoComplete="email" maxLength={254}/></label>
        <label>Quantity<input name="quantity" type="number" min={1} max={20} step={1} defaultValue={1} required/></label>
        <label>Fulfilment<select name="fulfilment" defaultValue="PICKUP"><option value="PICKUP">Store pickup</option><option value="DELIVERY">Delivery</option></select></label>
        <label className="purchase-address">Delivery address (required for delivery)<textarea name="address" autoComplete="street-address" rows={3} maxLength={500} placeholder="Enter your delivery address"/></label>
      </div>
      <label className="purchase-consent"><input type="checkbox" required/> I agree to share these details with the shop in WhatsApp to respond to this order request.</label>
      {error&&<p role="alert" className="purchase-error">{error}</p>}
      <button className="primary-btn" type="submit" disabled={!whatsappNumber}>Continue in WhatsApp</button>
      {!whatsappNumber&&<p role="status" className="purchase-help">The shop has not configured a WhatsApp number yet.</p>}
    </form>
  </section>;
}
