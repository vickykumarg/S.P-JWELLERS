"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

type User={id:string;name:string;email:string;status:"ACTIVE"|"DISABLED";userRoles:{role:{name:string;key:string}}[]};
const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";

export function UsersManager() {
  const [users,setUsers]=useState<User[]>([]);
  const [authorized,setAuthorized]=useState<boolean|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  async function load() {
    try {
      const session=await fetch(`${api}/auth/me`,{credentials:"include"});
      if(session.status===401){setAuthorized(false);return;}
      if(!session.ok)throw new Error();
      const identity=await session.json() as {permissions:string[]};
      if(!identity.permissions.includes("user.manage")){setAuthorized(false);return;}
      const response=await fetch(`${api}/users`,{credentials:"include"});
      if(!response.ok)throw new Error();
      setUsers(await response.json() as User[]);setAuthorized(true);
    }catch{setError("User accounts could not be loaded.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{const timer=window.setTimeout(()=>{void load();},0);return()=>window.clearTimeout(timer);},[]);

  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try {
      const csrf=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrf.ok)throw new Error("Could not verify the request.");
      const {csrfToken}=await csrf.json() as {csrfToken:string};
      const response=await fetch(`${api}/users`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify({
        name:String(form.get("name")),email:String(form.get("email")),password:String(form.get("password")),roleKey:String(form.get("roleKey")),
      })});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Account could not be created.");
      setNotice("Staff account created.");formElement.reset();await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Account could not be created.");}
    finally{setSaving(false);}
  }

  async function setStatus(user:User) {
    setError("");setNotice("");
    try {
      const csrf=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrf.ok)throw new Error("Could not verify the request.");
      const {csrfToken}=await csrf.json() as {csrfToken:string};
      const response=await fetch(`${api}/users/${user.id}/status`,{method:"PATCH",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify({status:user.status==="ACTIVE"?"DISABLED":"ACTIVE"})});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Account status update failed.");
      setNotice(`${user.email} account status updated.`);await load();
    }catch(reason){setError(reason instanceof Error?reason.message:"Account status update failed.");}
  }

  if(loading&&authorized===null)return <main className="section"><p role="status">Loading staff accounts…</p></main>;
  if(authorized===false)return <main className="section"><h1>Owner access required</h1><p>User administration is restricted.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;
  return <main className="admin-shell"><aside className="admin-sidebar"><div className="admin-logo">Aurelia Admin</div><nav className="admin-nav"><Link href="/admin">Dashboard</Link><Link href="/admin/items">Items</Link><Link href="/admin/stock">Stock</Link><Link href="/admin/rates">Rates</Link><Link className="active" href="/admin/users">Users</Link></nav></aside>
    <section className="admin-main"><div className="admin-top"><div><small>Owner-only account management</small><h1>Staff users</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-panel" style={{marginBottom:20}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24}}>Create staff account</h2><form onSubmit={create} className="form-grid">
        <label>Name<input className="filter" name="name" required minLength={2}/></label>
        <label>Email<input className="filter" name="email" type="email" required autoComplete="off"/></label>
        <label>Initial password<input className="filter" name="password" type="password" minLength={16} required autoComplete="new-password"/></label>
        <label>Role<select className="filter" name="roleKey"><option value="MANAGER">Manager</option><option value="CASHIER">Cashier</option><option value="INVENTORY">Inventory</option></select></label>
        <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Create account"}</button>
      </form><p style={{fontSize:12,color:"#777"}}>Use a unique initial password and share it through a secure channel. Staff can change it after signing in under Security. Self-service password recovery is not available.</p></div>
      <div className="admin-panel"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {users.map((user)=><tr key={user.id}><td>{user.name}</td><td>{user.email}</td><td>{user.userRoles.map((entry)=>entry.role.name).join(", ")}</td><td>{user.status}</td><td><button className="secondary-btn" style={{height:34}} onClick={()=>void setStatus(user)}>{user.status==="ACTIVE"?"Disable":"Enable"}</button></td></tr>)}
      </tbody></table>{users.length===0&&<p>No users found.</p>}</div>
    </section>
  </main>;
}
