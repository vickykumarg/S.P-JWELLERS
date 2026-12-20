"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import type { PublicRate } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";

const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";

function rupeesToPaise(value:string) {
  const match=/^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value);
  if(!match)throw new Error("Enter a rate with no more than two decimal places.");
  return (BigInt(match[1])*100n+BigInt((match[2]??"").padEnd(2,"0")||"0")).toString();
}

export function RatesManager() {
  const [rates,setRates]=useState<PublicRate[]>([]);
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  async function load() {
    try {
      const response=await fetch(`${api}/rates/current`,{credentials:"include"});
      if(response.status===401||response.status===403){setAuthorized(false);return;}
      if(!response.ok)throw new Error();
      const result=await response.json() as {data:PublicRate[]};
      setRates(result.data);setAuthorized(true);
    }catch{setError("Rate history could not be loaded.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try {
      const csrfResponse=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrfResponse.ok)throw new Error("Could not verify this change.");
      const {csrfToken}=await csrfResponse.json() as {csrfToken:string};
      const response=await fetch(`${api}/rates`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify({
        metal:String(form.get("metal")),purity:String(form.get("purity")),ratePaise:rupeesToPaise(String(form.get("rate"))),
        currency:"INR",unit:"GRAM",source:String(form.get("source")),note:String(form.get("note")||""),
        effectiveAt:new Date().toISOString(),
      })});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Rate update failed.");
      setNotice("New rate recorded; historical rates were not changed.");formElement.reset();await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Rate update failed.");}
    finally{setSaving(false);}
  }

  if(loading&&authorized===null)return <main className="section"><p role="status">Loading rates…</p></main>;
  if(authorized===false)return <main className="section"><h1>Rate access required</h1><p>Sign in with rate permissions to continue.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;
  return <main className="admin-shell"><aside className="admin-sidebar"><div className="admin-logo">Aurelia Admin</div><nav className="admin-nav"><Link href="/admin">Dashboard</Link><Link href="/admin/items">Items</Link><Link href="/admin/stock">Stock</Link><Link className="active" href="/admin/rates">Rates</Link></nav></aside>
    <section className="admin-main"><div className="admin-top"><div><small>Manual shop-entered rates</small><h1>Daily rates</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-panel" style={{marginBottom:20}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24}}>Add a rate revision</h2>
        <form onSubmit={submit} className="form-grid">
          <label>Metal<select name="metal" className="filter"><option value="GOLD">Gold</option><option value="SILVER">Silver</option><option value="PLATINUM">Platinum</option></select></label>
          <label>Purity<input className="filter" name="purity" required placeholder="22K"/></label>
          <label>Rate per gram (₹)<input className="filter" name="rate" required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?"/></label>
          <label>Source / note<input className="filter" name="source" required minLength={2} placeholder="Shop rate board"/></label>
          <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Record rate"}</button>
        </form>
        <p style={{fontSize:12,color:"#777"}}>Rates are saved as new history entries. They are not represented as live market data.</p>
      </div>
      <div className="admin-panel"><table className="admin-table"><thead><tr><th>Metal</th><th>Purity</th><th>Rate/g</th><th>Source</th><th>Effective</th></tr></thead><tbody>{rates.map((rate)=><tr key={`${rate.metal}-${rate.purity}`}><td>{rate.metal}</td><td>{rate.purity}</td><td>{formatPaise(rate.ratePaise)}</td><td>{rate.source}</td><td>{new Date(rate.effectiveAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td></tr>)}</tbody></table>{rates.length===0&&<p>No rates recorded.</p>}</div>
    </section>
  </main>;
}
