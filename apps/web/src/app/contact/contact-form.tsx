"use client";

import { FormEvent, useState } from "react";

const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";

export function ContactForm() {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [reference,setReference]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError("");setReference("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try {
      const phone=String(form.get("phone")??"");
      if(!/^\+?\d{8,15}$/.test(phone.replace(/[ ()-]/g,"")))throw new Error("Enter a valid phone number with 8 to 15 digits.");
      const response=await fetch(`${api}/public/contact`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
        name:String(form.get("name")),phone,email:String(form.get("email")||"")||undefined,
        message:String(form.get("message")),consent:form.get("consent")==="on",
      })});
      const result=await response.json() as {reference?:string;message?:string};
      if(!response.ok)throw new Error(result.message||"Your enquiry could not be saved.");
      if(!result.reference)throw new Error("The server did not confirm the enquiry.");
      setReference(result.reference);formElement.reset();
    }catch(reason){setError(reason instanceof Error?reason.message:"Your enquiry could not be sent.");}
    finally{setBusy(false);}
  }

  return <form onSubmit={submit} className="contact-form-panel">
    <label>Name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>
    <label>Mobile<input name="phone" type="tel" autoComplete="tel" required maxLength={20} placeholder="+91 98765 43210"/></label>
    <label>Email (optional)<input name="email" type="email" autoComplete="email"/></label>
    <label className="contact-wide">How can we help?<textarea name="message" required minLength={10} maxLength={2000} rows={5}/></label>
    <label className="check-label contact-wide"><input type="checkbox" name="consent" required/> I agree to the shop using my details to respond to this enquiry.</label>
    {error&&<p role="alert" className="contact-wide">{error}</p>}
    {reference&&<p role="status" className="contact-wide">Enquiry received. Reference: {reference}</p>}
    <button className="primary-btn" type="submit" disabled={busy}>{busy?"Submitting…":"Send enquiry"}</button>
  </form>;
}
