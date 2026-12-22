"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { AdminNavigation } from "../admin-navigation";

type Category = { id: string; name: string };
type Item = { id: string; sku: string; slug: string; name: string; metal: string; purity: string; grossWeight: string; hsnCode: string|null; taxCategory: string; websiteVisible: boolean; priceType:string };
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

async function csrfToken() {
  const response = await fetch(`${api}/auth/csrf`, { credentials:"include" });
  if (!response.ok) throw new Error("Could not verify this change. Try again.");
  return (await response.json() as {csrfToken:string}).csrfToken;
}

export function ItemsManager() {
  const [items,setItems] = useState<Item[]>([]);
  const [categories,setCategories] = useState<Category[]>([]);
  const [authorized,setAuthorized] = useState<boolean|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  async function load() {
    try {
      const session=await fetch(`${api}/auth/me`,{credentials:"include"});
      if(!session.ok){setAuthorized(false);return;}
      const current=await session.json() as {permissions:string[]};
      if(!current.permissions.includes("item.read")){setAuthorized(false);return;}
      const [itemResponse,categoryResponse]=await Promise.all([
        fetch(`${api}/items?limit=100`,{credentials:"include"}),
        fetch(`${api}/categories`,{credentials:"include"}),
      ]);
      if(!itemResponse.ok||!categoryResponse.ok)throw new Error("Could not load catalogue records.");
      const itemData=await itemResponse.json() as {data:Item[]};
      setItems(itemData.data);
      setCategories(await categoryResponse.json() as Category[]);
      setAuthorized(true);
    }catch{setError("Could not load items. Check the API connection and retry.");}
    finally{setLoading(false);}
  }

  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[]);

  async function createItem(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    setSaving(true);setError("");setNotice("");
    try {
      const token=await csrfToken();
      const payload={
        sku:String(form.get("sku")),slug:String(form.get("slug")),name:String(form.get("name")),
        categoryId:String(form.get("categoryId")),metal:String(form.get("metal")),purity:String(form.get("purity")),
        grossWeight:String(form.get("grossWeight")),netWeight:String(form.get("netWeight")),
        stoneWeight:String(form.get("stoneWeight")||"0"),makingChargeMode:String(form.get("makingChargeMode")),
        makingChargeValue:String(form.get("makingChargeValue")||"0"),websiteVisible:form.get("websiteVisible")==="on",
        onlineSaleEnabled:false,priceType:String(form.get("priceType")),
        hsnCode:String(form.get("hsnCode")||"")||undefined,taxCategory:String(form.get("taxCategory")),
        pricesTaxInclusive:form.get("pricesTaxInclusive")==="on",
        displayPricePaise:String(form.get("displayPricePaise")||"")||undefined,
      };
      const response=await fetch(`${api}/items`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":token},body:JSON.stringify(payload)});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Item could not be saved.");
      setNotice("Item created.");
      formElement.reset();
      await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Item could not be saved.");}
    finally{setSaving(false);}
  }

  async function toggleVisibility(item:Item) {
    setError("");setNotice("");
    try {
      const token=await csrfToken();
      const response=await fetch(`${api}/items/${item.id}`,{method:"PATCH",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":token},body:JSON.stringify({websiteVisible:!item.websiteVisible})});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Visibility update failed.");
      setNotice(`${item.name} is now ${item.websiteVisible?"hidden":"published"}.`);
      await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Visibility update failed.");}
  }

  if(loading&&authorized===null)return <main className="section"><p role="status">Loading catalogue…</p></main>;
  if(authorized===false)return <main className="section"><h1>Authorized sign-in required</h1><p>You need item access to manage this catalogue.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;

  return <main className="admin-shell"><AdminNavigation active="/admin/items"/>
    <section className="admin-main"><div className="admin-top"><div><small>Catalogue administration</small><h1>Items</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-panel" style={{marginBottom:20}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24}}>Create item</h2>
        {categories.length===0?<p>Create a category before adding catalogue items.</p>:<form onSubmit={createItem} className="form-grid">
          <label>SKU<input className="filter" name="sku" required minLength={2}/></label>
          <label>URL slug<input className="filter" name="slug" required pattern="[a-z0-9-]+"/></label>
          <label>Product name<input className="filter" name="name" required minLength={2}/></label>
          <label>Category<select className="filter" name="categoryId" required>{categories.map((category)=><option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
          <label>Metal<select className="filter" name="metal"><option value="GOLD">Gold</option><option value="SILVER">Silver</option><option value="PLATINUM">Platinum</option><option value="OTHER">Other / no metal</option></select></label>
          <label>Purity<input className="filter" name="purity" required placeholder="22K"/></label>
          <label>HSN/SAC (optional for development)<input className="filter" name="hsnCode" pattern="[0-9]{4,8}" maxLength={8}/></label>
          <label>GST category<select className="filter" name="taxCategory"><option value="QUALIFYING_JEWELLERY">Qualifying jewellery</option><option value="IMITATION_JEWELLERY">Imitation jewellery</option><option value="REPAIR_SERVICE">Repair service</option><option value="POLISHING_SERVICE">Polishing service</option><option value="JOB_WORK">Job work</option></select></label>
          <label>Fixed unit price (paise; for non-metal items)<input className="filter" name="displayPricePaise" inputMode="numeric" pattern="[0-9]{1,15}"/></label>
          <label className="check-label"><input type="checkbox" name="pricesTaxInclusive"/> Unit price includes GST</label>
          <label>Gross weight (g)<input className="filter" name="grossWeight" required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,3})?"/></label>
          <label>Net weight (g)<input className="filter" name="netWeight" required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,3})?"/></label>
          <label>Stone weight (g)<input className="filter" name="stoneWeight" defaultValue="0" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,3})?"/></label>
          <label>Making charge mode<select className="filter" name="makingChargeMode"><option value="PER_GRAM_PAISE">Paise per gram</option><option value="PERCENT">Percent</option><option value="FIXED_PAISE">Fixed paise</option></select></label>
          <label>Making charge value<input className="filter" name="makingChargeValue" defaultValue="0" required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,4})?"/></label>
          <label>Price type<select className="filter" name="priceType"><option value="INDICATIVE">Indicative</option><option value="FIXED">Fixed</option></select></label>
          <label className="check-label"><input type="checkbox" name="websiteVisible"/> Publish on website</label>
          <button className="primary-btn" type="submit" disabled={saving}>{saving?"Saving…":"Create item"}</button>
        </form>}
      </div>
      <div className="admin-panel"><table className="admin-table"><thead><tr><th>Item</th><th>SKU</th><th>Metal</th><th>Gross</th><th>Website</th><th>Action</th></tr></thead><tbody>
        {items.map((item)=><tr key={item.id}><td>{item.name}</td><td>{item.sku}</td><td>{item.metal} {item.purity}</td><td>{item.grossWeight} g</td><td>{item.websiteVisible?"Published":"Hidden"}</td><td><button className="secondary-btn" style={{height:34}} onClick={()=>void toggleVisibility(item)}>{item.websiteVisible?"Unpublish":"Publish"}</button></td></tr>)}
      </tbody></table>{items.length===0&&<p>No items yet.</p>}</div>
    </section>
  </main>;
}
