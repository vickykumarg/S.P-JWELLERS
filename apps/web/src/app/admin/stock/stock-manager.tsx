"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

type StockItem = { id:string;sku:string;name:string;metal:string;purity:string;balance:string };
const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";

export function StockManager() {
  const [items,setItems]=useState<StockItem[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  async function load() {
    try {
      const response=await fetch(`${api}/stock`,{credentials:"include"});
      if(response.status===401||response.status===403){setAuthorized(false);return;}
      if(!response.ok)throw new Error();
      const result=await response.json() as {data:StockItem[]};
      setItems(result.data);setAuthorized(true);
    }catch{setError("Stock balances could not be loaded.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    const isAdjustment=form.get("operation")==="adjustment";
    try {
      const csrfResponse=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrfResponse.ok)throw new Error("Could not verify this change.");
      const {csrfToken}=await csrfResponse.json() as {csrfToken:string};
      const body=isAdjustment
        ?{itemId:String(form.get("itemId")),delta:String(form.get("quantity")),reason:String(form.get("reason"))}
        :{itemId:String(form.get("itemId")),quantity:String(form.get("quantity")),reason:String(form.get("reason"))};
      const response=await fetch(`${api}/stock/${isAdjustment?"adjustments":"receipts"}`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify(body)});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Stock movement failed.");
      setNotice("Stock movement recorded.");formElement.reset();await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Stock movement failed.");}
    finally{setSaving(false);}
  }

  if(loading&&authorized===null)return <main className="section"><p role="status">Loading stock…</p></main>;
  if(authorized===false)return <main className="section"><h1>Stock access required</h1><p>Sign in with stock permissions to continue.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;
  return <main className="admin-shell"><aside className="admin-sidebar"><div className="admin-logo">Aurelia Admin</div><nav className="admin-nav"><Link href="/admin">Dashboard</Link><Link href="/admin/items">Items</Link><Link className="active" href="/admin/stock">Stock</Link><Link href="/admin/rates">Rates</Link></nav></aside>
    <section className="admin-main"><div className="admin-top"><div><small>Append-only movement ledger</small><h1>Stock</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-panel" style={{marginBottom:20}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24}}>Record stock movement</h2>
        <form onSubmit={submit} className="form-grid">
          <label>Operation<select className="filter" name="operation"><option value="receipt">Receipt</option><option value="adjustment">Adjustment (+/-)</option></select></label>
          <label>Item<select className="filter" name="itemId" required>{items.map((item)=><option key={item.id} value={item.id}>{item.sku} — {item.name}</option>)}</select></label>
          <label>Quantity / signed delta<input className="filter" name="quantity" required inputMode="decimal" pattern="-?[0-9]+([.][0-9]{1,3})?"/></label>
          <label>Reason<input className="filter" name="reason" required minLength={5}/></label>
          <button className="primary-btn" disabled={saving||items.length===0}>{saving?"Saving…":"Record movement"}</button>
        </form>
        <p style={{fontSize:12,color:"#777"}}>Use a positive receipt quantity. Adjustments require an explanatory reason and are recorded permanently.</p>
      </div>
      <div className="admin-panel"><table className="admin-table"><thead><tr><th>SKU</th><th>Item</th><th>Metal</th><th>Balance</th></tr></thead><tbody>{items.map((item)=><tr key={item.id}><td>{item.sku}</td><td>{item.name}</td><td>{item.metal} {item.purity}</td><td>{item.balance}</td></tr>)}</tbody></table>{items.length===0&&<p>No active items to track.</p>}</div>
    </section>
  </main>;
}
