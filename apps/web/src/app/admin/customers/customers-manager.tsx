"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminNavigation } from "../admin-navigation";
import { formatPaise } from "@/lib/money";

type Customer={id:string;name:string;phone:string;email:string|null;stateCode:string|null;gstin:string|null;type:string;createdAt:string};
type Ledger={
  id:string;name:string;phone:string;email:string|null;address:string|null;stateCode:string|null;gstin:string|null;type:string;
  invoices:{id:string;number:string;status:string;totalPaise:string;paidPaise:string;issuedAt:string}[];
  orders:{id:string;number:string;status:string;paymentStatus:string;totalPaise:string;createdAt:string}[];
};
type User={permissions:string[]};
const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";
const pageSize=25;
const indianStates=[
  ["01","Jammu and Kashmir"],["02","Himachal Pradesh"],["03","Punjab"],["04","Chandigarh"],["05","Uttarakhand"],
  ["06","Haryana"],["07","Delhi"],["08","Rajasthan"],["09","Uttar Pradesh"],["10","Bihar"],["11","Sikkim"],
  ["12","Arunachal Pradesh"],["13","Nagaland"],["14","Manipur"],["15","Mizoram"],["16","Tripura"],
  ["17","Meghalaya"],["18","Assam"],["19","West Bengal"],["20","Jharkhand"],["21","Odisha"],["22","Chhattisgarh"],
  ["23","Madhya Pradesh"],["24","Gujarat"],["25","Daman and Diu"],["26","Dadra and Nagar Haveli"],
  ["27","Maharashtra"],["28","Andhra Pradesh"],["29","Karnataka"],["30","Goa"],["31","Lakshadweep"],
  ["32","Kerala"],["33","Tamil Nadu"],["34","Puducherry"],["35","Andaman and Nicobar Islands"],
  ["36","Telangana"],["37","Andhra Pradesh"],["38","Ladakh"],
] as const;

export function CustomersManager() {
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [canWrite,setCanWrite]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [searchInput,setSearchInput]=useState("");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(1);
  const [totalPages,setTotalPages]=useState(1);
  const [ledger,setLedger]=useState<Ledger|null>(null);

  const load=useCallback(async (pageNumber=page,searchTerm=search) => {
    setLoading(true);setError("");
    try {
      const session=await fetch(`${api}/auth/me`,{credentials:"include"});
      if(session.status===401){setAuthorized(false);return;}
      if(!session.ok)throw new Error("Could not verify the current session.");
      const user=await session.json() as User;
      if(!user.permissions.includes("customer.read")){setAuthorized(false);return;}
      setAuthorized(true);setCanWrite(user.permissions.includes("customer.write"));
      const params=new URLSearchParams({page:String(pageNumber),limit:String(pageSize)});
      if(searchTerm)params.set("q",searchTerm);
      const response=await fetch(`${api}/customers?${params}`,{credentials:"include"});
      if(!response.ok)throw new Error("Customer records could not be loaded.");
      const result=await response.json() as {data:Customer[];totalPages:number};
      setCustomers(result.data);setTotalPages(Math.max(1,result.totalPages));
    }catch(reason){setError(reason instanceof Error?reason.message:"Customer records could not be loaded.");}
    finally{setLoading(false);}
  },[page,search]);

  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[load]);

  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try {
      const csrf=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrf.ok)throw new Error("Could not verify the request.");
      const {csrfToken}=await csrf.json() as {csrfToken:string};
      const email=String(form.get("email")).trim();
      const response=await fetch(`${api}/customers`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify({
        name:String(form.get("name")).trim(),phone:String(form.get("phone")),email:email||undefined,
        address:String(form.get("address")).trim()||undefined,notes:String(form.get("notes")).trim()||undefined,
        type:String(form.get("type")),stateCode:String(form.get("stateCode"))||undefined,
        gstin:String(form.get("gstin")).trim().toUpperCase()||undefined,
      })});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Customer could not be created.");
      setNotice("Customer record created.");formElement.reset();setPage(1);setSearch("");
      await load(1,"");
    }catch(reason){setError(reason instanceof Error?reason.message:"Customer could not be created.");}
    finally{setSaving(false);}
  }

  async function openLedger(customer:Customer) {
    setError("");setLedger(null);
    try {
      const response=await fetch(`${api}/customers/${customer.id}/ledger`,{credentials:"include"});
      if(!response.ok)throw new Error("Customer ledger could not be loaded.");
      setLedger(await response.json() as Ledger);
    }catch(reason){setError(reason instanceof Error?reason.message:"Customer ledger could not be loaded.");}
  }

  function applySearch(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setPage(1);setSearch(searchInput.trim());
  }

  if(loading&&authorized===null)return <main className="section"><p role="status">Loading customers…</p></main>;
  if(authorized===false)return <main className="section"><h1>Customer access required</h1><p>Sign in with customer access to view customer records.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;
  return <main className="admin-shell"><AdminNavigation active="/admin/customers"/>
    <section className="admin-main"><div className="admin-top"><div><small>Customer records and purchase ledger</small><h1>Customers</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      {canWrite&&<div className="admin-panel" style={{marginBottom:20}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24}}>Add customer</h2><form onSubmit={create} className="form-grid">
        <label>Name<input className="filter" name="name" required minLength={2} maxLength={120}/></label>
        <label>Phone (E.164 format)<input className="filter" name="phone" type="tel" required pattern="\+?[1-9][0-9]{7,14}" placeholder="+919876543210"/></label>
        <label>Email (optional)<input className="filter" name="email" type="email" autoComplete="email"/></label>
        <label>Address (optional)<input className="filter" name="address" maxLength={500}/></label>
        <label>Customer type<select className="filter" name="type"><option value="B2C">B2C</option><option value="B2B">B2B</option></select></label>
        <label>State<select className="filter" name="stateCode" defaultValue="10"><option value="">Not specified</option>{indianStates.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
        <label>GSTIN (required for B2B)<input className="filter" name="gstin" maxLength={15} pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][A-Za-z0-9]Z[A-Za-z0-9]"/></label>
        <label>Staff notes (optional)<input className="filter" name="notes" maxLength={1000}/></label>
        <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Create customer"}</button>
      </form></div>}
      <div className="admin-panel">
        <form onSubmit={applySearch} style={{display:"flex",gap:10,marginBottom:16}}><label style={{flex:1}}>Search name or phone<input className="filter" value={searchInput} onChange={(event)=>setSearchInput(event.target.value)} placeholder="Search customers"/></label><button className="secondary-btn" type="submit">Search</button></form>
        <table className="admin-table"><thead><tr><th>Name</th><th>Phone</th><th>Type</th><th>State</th><th>GSTIN</th><th>Added</th><th>Ledger</th></tr></thead><tbody>
          {customers.map((customer)=><tr key={customer.id}><td>{customer.name}</td><td>{customer.phone}</td><td>{customer.type}</td><td>{customer.stateCode||"—"}</td><td>{customer.gstin||"—"}</td><td>{new Date(customer.createdAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td><button className="secondary-btn" style={{height:34}} onClick={()=>void openLedger(customer)}>View</button></td></tr>)}
        </tbody></table>
        {!loading&&customers.length===0&&<p>{search?"No customers match your search.":"No customer records yet."}</p>}
        {totalPages>1&&<div style={{display:"flex",justifyContent:"center",alignItems:"center",gap:16,marginTop:20}}><button className="secondary-btn" disabled={page<=1||loading} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page} of {totalPages}</span><button className="secondary-btn" disabled={page>=totalPages||loading} onClick={()=>setPage(page+1)}>Next</button></div>}
      </div>
    </section>
    {ledger&&<div role="presentation" onClick={()=>setLedger(null)} style={{position:"fixed",inset:0,zIndex:20,background:"rgba(0,0,0,.4)",display:"grid",placeItems:"center",padding:20}}>
      <section role="dialog" aria-modal="true" aria-labelledby="ledger-title" className="admin-panel" onClick={(event)=>event.stopPropagation()} style={{width:"min(900px,100%)",maxHeight:"90vh",overflow:"auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:20,alignItems:"start"}}><div><h2 id="ledger-title" style={{fontFamily:"var(--font-serif)",fontSize:28,margin:0}}>{ledger.name}</h2><p>{ledger.phone}{ledger.email?` · ${ledger.email}`:""}</p><p>{ledger.type}{ledger.stateCode?` · State code ${ledger.stateCode}`:""}{ledger.gstin?` · ${ledger.gstin}`:""}</p>{ledger.address&&<p>{ledger.address}</p>}</div><button className="secondary-btn" onClick={()=>setLedger(null)} aria-label="Close customer ledger">Close</button></div>
        <h3>Invoices</h3><table className="admin-table"><thead><tr><th>Invoice</th><th>Date</th><th>Status</th><th>Total</th><th>Paid</th></tr></thead><tbody>{ledger.invoices.map((invoice)=><tr key={invoice.id}><td>{invoice.number}</td><td>{new Date(invoice.issuedAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td>{invoice.status}</td><td>{formatPaise(invoice.totalPaise)}</td><td>{formatPaise(invoice.paidPaise)}</td></tr>)}</tbody></table>{ledger.invoices.length===0&&<p>No invoices.</p>}
        <h3>Online orders</h3><table className="admin-table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th>Total</th></tr></thead><tbody>{ledger.orders.map((order)=><tr key={order.id}><td>{order.number}</td><td>{new Date(order.createdAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td>{order.status}</td><td>{order.paymentStatus}</td><td>{formatPaise(order.totalPaise)}</td></tr>)}</tbody></table>{ledger.orders.length===0&&<p>No online orders.</p>}
      </section>
    </div>}
  </main>;
}
