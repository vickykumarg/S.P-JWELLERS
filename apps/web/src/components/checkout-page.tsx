"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import type { CartEntry } from "./storefront-context";
import { formatPaise } from "@/lib/money";
import { useStorefront } from "./storefront-context";

function subtotalOf(cart: CartEntry[]): string | null {
  if(cart.some(({item})=>item.displayPricePaise===null))return null;
  return cart.reduce((sum,{item,quantity})=>sum+BigInt(item.displayPricePaise!)*BigInt(quantity),0n).toString();
}

export function CheckoutPage({ whatsappNumber }:{whatsappNumber:string|null}) {
  const { cart,ready,storageError }=useStorefront();
  const [fulfilment,setFulfilment]=useState("DELIVERY");
  const [error,setError]=useState("");
  const subtotal=subtotalOf(cart);
  const destination=(whatsappNumber??"").replace(/\D/g,"");

  function requestOnWhatsApp(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");
    if(destination.length<8||destination.length>15){setError("The shop WhatsApp number is not configured.");return;}
    if(cart.length===0){setError("Your bag is empty. Add a product before continuing.");return;}
    const form=new FormData(event.currentTarget);
    const name=String(form.get("name")??"").trim();
    const phone=String(form.get("phone")??"").trim();
    const cleanPhone=phone.replace(/[ ()-]/g,"");
    const email=String(form.get("email")??"").trim();
    if(!/^\+?\d{8,15}$/.test(cleanPhone)){setError("Enter a valid phone number with 8 to 15 digits.");return;}
    const address=[
      form.get("house"),form.get("street"),form.get("landmark"),form.get("city"),form.get("state"),form.get("pincode"),
    ].map((value)=>String(value??"").trim()).filter(Boolean).join(", ");
    if(fulfilment==="DELIVERY"&&!address){setError("Enter your delivery address or choose store pickup.");return;}
    const lines=cart.map(({item,quantity})=>[
      `${item.name} (SKU ${item.sku})`,
      `Quantity: ${quantity}; unit price: ${formatPaise(item.displayPricePaise)} (${item.priceType.toLowerCase()})`,
      `Metal/purity: ${item.metal} ${item.purity}; gross weight: ${item.grossWeight} g`,
    ].join("\n")).join("\n\n");
    const message=[
      "Hello, I would like to request these items. Please confirm availability and final pricing.",
      "",
      "ITEMS",
      lines,
      `Displayed subtotal: ${subtotal===null?"Price on request":formatPaise(subtotal)}`,
      "Taxes and delivery are not included; please confirm the final amount.",
      "",
      "CUSTOMER",
      `Name: ${name}`,
      `Phone: ${phone}`,
      email?`Email: ${email}`:null,
      `Fulfilment requested: ${fulfilment==="DELIVERY"?"Delivery":"Store pickup"}`,
      fulfilment==="DELIVERY"?`Address: ${address}`:null,
      "",
      "This is an unconfirmed request. Please contact me before processing.",
    ].filter((line):line is string=>line!==null).join("\n");
    window.location.assign(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`);
  }

  if(!ready)return <div className="empty-state" aria-busy="true"><p>Loading your bag…</p></div>;
  if(cart.length===0)return <div className="empty-state">{storageError&&<p className="storage-warning" role="alert">{storageError}</p>}<span className="eyebrow">Guest checkout</span><h1>Your bag is empty.</h1><p>Add a piece before entering checkout details. No account is needed.</p><Link className="primary-btn" href="/catalogue">Browse jewellery</Link></div>;

  return <div className="checkout-layout">
    {storageError&&<p className="storage-warning" role="alert">{storageError}</p>}
    <form className="checkout-form" onSubmit={requestOnWhatsApp}>
      <section className="checkout-form-section"><span className="step-number">01</span><div><h2>Customer details</h2><p>No account or registration is required.</p></div>
        <div className="checkout-fields">
          <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
          <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="+91 98765 43210"/></label>
          <label>Email address <span>(optional)</span><input name="email" type="email" autoComplete="email" maxLength={254}/></label>
        </div>
      </section>
      <section className="checkout-form-section"><span className="step-number">02</span><div><h2>Delivery address</h2><p>Choose delivery or store pickup; the shop must confirm arrangements.</p></div>
        <div className="checkout-fulfilment"><label><input type="radio" name="fulfilment" checked={fulfilment==="DELIVERY"} onChange={() => setFulfilment("DELIVERY")}/> Delivery</label><label><input type="radio" name="fulfilment" checked={fulfilment==="PICKUP"} onChange={() => setFulfilment("PICKUP")}/> Store pickup</label></div>
        {fulfilment==="DELIVERY"&&<div className="checkout-fields">
          <label>House / flat<input name="house" autoComplete="address-line1" required={fulfilment==="DELIVERY"} maxLength={120}/></label>
          <label>Street / area<input name="street" autoComplete="address-line2" required={fulfilment==="DELIVERY"} maxLength={180}/></label>
          <label>City<input name="city" autoComplete="address-level2" required={fulfilment==="DELIVERY"} maxLength={100}/></label>
          <label>State<input name="state" autoComplete="address-level1" required={fulfilment==="DELIVERY"} maxLength={100}/></label>
          <label>PIN code<input name="pincode" inputMode="numeric" autoComplete="postal-code" required={fulfilment==="DELIVERY"} minLength={6} maxLength={6} pattern="[0-9]{6}"/></label>
          <label>Landmark <span>(optional)</span><input name="landmark" maxLength={150}/></label>
        </div>}
      </section>
      <label className="checkout-consent"><input type="checkbox" required/> I consent to sharing these details and the selected items with the shop in WhatsApp to respond to this request.</label>
      {error&&<p role="alert" className="checkout-error">{error}</p>}
      <div className="checkout-payment">
        <h2>Payment</h2>
        <p>Secure online payment is not available on this site yet. No order or payment will be created here.</p>
        <button className="secondary-btn" type="button" disabled>Pay now</button>
      </div>
      <button className="primary-btn" type="submit" disabled={!whatsappNumber}>Request order in WhatsApp</button>
      {!whatsappNumber&&<p role="status" className="purchase-help">The shop has not configured a WhatsApp number yet.</p>}
    </form>
    <aside className="checkout-summary">
      <span className="eyebrow">Your selection</span><h2>Order summary</h2>
      {cart.map(({item,quantity})=><div className="checkout-summary-item" key={item.id}>
        {item.images[0]&&<img src={item.images[0].objectKey} alt={item.images[0].alt}/>}
        <div><strong>{item.name}</strong><span>Qty {quantity} · {item.purity}</span></div>
        <strong>{item.displayPricePaise===null?"On request":formatPaise((BigInt(item.displayPricePaise)*BigInt(quantity)).toString())}</strong>
      </div>)}
      <div className="checkout-summary-total"><span>Displayed subtotal</span><strong>{subtotal===null?"Price on request":formatPaise(subtotal)}</strong></div>
      <p>Taxes, discounts and shipping are not calculated because the shop has not published checkout rules. Confirm the final quote before paying.</p>
    </aside>
  </div>;
}
