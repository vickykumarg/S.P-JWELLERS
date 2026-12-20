"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type CustomOrderFormProps = { whatsappNumber: string | null };

export function CustomOrderForm({ whatsappNumber }: CustomOrderFormProps) {
  const [error, setError] = useState("");
  const destination = (whatsappNumber ?? "").replace(/\D/g, "");

  function submitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (destination.length < 8 || destination.length > 15) {
      setError("The shop WhatsApp number is not configured. Please use the general customer query link.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const name = value("name");
    const phone = value("phone");
    const cleanPhone = phone.replace(/[ ()-]/g, "");
    const email = value("email");
    const budget = value("budget");

    if (!/^\+?\d{8,15}$/.test(cleanPhone)) {
      setError("Enter a valid phone number with 8 to 15 digits.");
      return;
    }
    if (budget && !/^\d{1,9}(?:\.\d{1,2})?$/.test(budget)) {
      setError("Enter a valid budget in rupees, or leave the budget blank.");
      return;
    }

    const design = value("design");
    const itemDetails = [
      `Jewellery type: ${value("type")}`,
      `Design / requirements: ${design}`,
      `Preferred metal: ${value("metal")}`,
      value("purity") ? `Purity preference: ${value("purity")}` : null,
      value("size") ? `Size / measurements: ${value("size")}` : null,
      value("stones") ? `Gemstone details: ${value("stones")}` : null,
      budget ? `Approximate budget: Rs ${budget}` : null,
      value("occasion") ? `Occasion: ${value("occasion")}` : null,
      value("neededBy") ? `Preferred date: ${value("neededBy")}` : null,
      `Fulfilment preference: ${value("fulfilment")}`,
      value("city") ? `City: ${value("city")}` : null,
      value("pincode") ? `PIN code: ${value("pincode")}` : null,
      value("notes") ? `Additional notes: ${value("notes")}` : null,
    ].filter((line): line is string => line !== null);

    const message = [
      "Hello, I would like to enquire about a custom jewellery piece. Please review my requirements and advise on feasibility, final pricing and timelines.",
      "",
      "CUSTOM PIECE",
      ...itemDetails,
      "",
      "CUSTOMER",
      `Name: ${name}`,
      `Phone: ${phone}`,
      email ? `Email: ${email}` : null,
      "",
      "This is an enquiry only, not a confirmed order. I will review this message and send it to the shop in WhatsApp.",
    ].filter((line): line is string => line !== null).join("\n");

    window.location.assign(`https://wa.me/${destination}?text=${encodeURIComponent(message)}`);
  }

  return <div className="custom-order-layout">
    <form className="custom-order-form" onSubmit={submitEnquiry}>
      <section className="custom-order-section">
        <div className="custom-order-section-heading"><span className="step-number">01</span><div><h2>Your idea</h2><p>Share enough detail for the shop to understand what you have in mind.</p></div></div>
        <div className="custom-order-fields">
          <label>Jewellery type
            <select name="type" required defaultValue="">
              <option value="" disabled>Select a piece</option>
              <option>Ring</option><option>Necklace</option><option>Earrings</option><option>Bangles</option><option>Bracelet</option><option>Pendant</option><option>Other / not sure</option>
            </select>
          </label>
          <label>Preferred metal
            <select name="metal" required defaultValue="">
              <option value="" disabled>Select a preference</option>
              <option>Gold</option><option>Silver</option><option>Platinum</option><option>Not sure - please advise</option>
            </select>
          </label>
          <label>Purity preference <span>(optional)</span>
            <select name="purity" defaultValue="">
              <option value="">Not sure / no preference</option><option>24K</option><option>22K</option><option>18K</option><option>14K</option><option>925 silver</option><option>Other / please advise</option>
            </select>
          </label>
          <label>Size or measurements <span>(optional)</span><input name="size" maxLength={120} placeholder="For example, ring size or chain length"/></label>
          <label className="custom-order-wide">Design or requirements
            <textarea name="design" required minLength={10} maxLength={1000} rows={5} placeholder="Describe the style, shape, finish or details you would like."/>
          </label>
          <label className="custom-order-wide">Gemstone details <span>(optional)</span><textarea name="stones" maxLength={300} rows={2} placeholder="Stone type, colour or 'please advise'"/></label>
        </div>
        <p className="custom-order-note">Reference photos are not uploaded by this form. After WhatsApp opens, you can attach images before sending your enquiry.</p>
      </section>

      <section className="custom-order-section">
        <div className="custom-order-section-heading"><span className="step-number">02</span><div><h2>Budget and timing</h2><p>These details are optional and help the shop respond to your request.</p></div></div>
        <div className="custom-order-fields">
          <label>Approximate budget in rupees <span>(optional)</span><input name="budget" type="number" min="0" max="999999999" step="0.01" placeholder="Leave blank if undecided"/></label>
          <label>Occasion <span>(optional)</span><input name="occasion" maxLength={100} placeholder="For example, a gift or celebration"/></label>
          <label>Preferred date <span>(optional)</span><input name="neededBy" type="date"/></label>
          <label>Fulfilment preference
            <select name="fulfilment" defaultValue="Discuss with the shop">
              <option>Discuss with the shop</option><option>Delivery</option><option>Store pickup</option>
            </select>
          </label>
          <label>City <span>(optional)</span><input name="city" autoComplete="address-level2" maxLength={100}/></label>
          <label>PIN code <span>(optional)</span><input name="pincode" inputMode="numeric" autoComplete="postal-code" minLength={6} maxLength={6} pattern="[0-9]{6}" placeholder="6 digits"/></label>
          <label className="custom-order-wide">Additional notes <span>(optional)</span><textarea name="notes" maxLength={500} rows={3} placeholder="Anything else the shop should know?"/></label>
        </div>
      </section>

      <section className="custom-order-section">
        <div className="custom-order-section-heading"><span className="step-number">03</span><div><h2>How can the shop reach you?</h2><p>Your details are included in the prepared WhatsApp message.</p></div></div>
        <div className="custom-order-fields">
          <label>Full name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
          <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="+91 98765 43210"/></label>
          <label className="custom-order-wide">Email address <span>(optional)</span><input name="email" type="email" autoComplete="email" maxLength={254}/></label>
        </div>
      </section>

      <label className="custom-order-consent"><input type="checkbox" required/> I agree to share these details with the shop after reviewing the prepared WhatsApp message.</label>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="primary-btn" type="submit" disabled={!whatsappNumber}>Continue with custom enquiry on WhatsApp</button>
      {!whatsappNumber && <p className="purchase-help" role="status">The shop has not configured a WhatsApp number. Please use the general customer query link instead.</p>}
    </form>

    <aside className="custom-order-aside">
      <span className="eyebrow">A personal request</span>
      <h2>Made around your idea</h2>
      <p>Tell the shop what you are looking for. They can confirm whether it is possible and discuss the final specifications, price and timing with you.</p>
      <p>Submitting this form opens WhatsApp with a draft message. It does not place an order or take payment.</p>
      <Link className="secondary-btn" href="/contact">Ask a general question</Link>
    </aside>
  </div>;
}
