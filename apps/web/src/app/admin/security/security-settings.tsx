"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const api=process.env.NEXT_PUBLIC_API_URL??"http://localhost:4000/api/v1";

export function SecuritySettings() {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const router=useRouter();
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError("");setNotice("");
    const formElement=event.currentTarget;
    const form=new FormData(formElement);
    try {
      const csrf=await fetch(`${api}/auth/csrf`,{credentials:"include"});
      if(!csrf.ok)throw new Error("Could not verify the request.");
      const {csrfToken}=await csrf.json() as {csrfToken:string};
      const response=await fetch(`${api}/auth/change-password`,{method:"POST",credentials:"include",headers:{"content-type":"application/json","x-csrf-token":csrfToken},body:JSON.stringify({currentPassword:String(form.get("currentPassword")),newPassword:String(form.get("newPassword"))})});
      const result=await response.json() as {message?:string};
      if(!response.ok)throw new Error(result.message||"Password change failed.");
      setNotice(result.message||"Password changed. Sign in again.");formElement.reset();
      window.setTimeout(()=>router.push("/login"),1200);
    }catch(reason){setError(reason instanceof Error?reason.message:"Password change failed.");}
    finally{setBusy(false);}
  }
  return <main className="admin-shell"><aside className="admin-sidebar"><div className="admin-logo">Aurelia Admin</div><nav className="admin-nav"><Link href="/admin">Dashboard</Link><Link href="/admin/security" className="active">Security</Link></nav></aside>
    <section className="admin-main"><div className="admin-top"><div><small>Account security</small><h1>Change password</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>
      <form className="admin-panel form-grid" onSubmit={submit} style={{gridTemplateColumns:"1fr"}}>
        <label>Current password<input className="filter" type="password" name="currentPassword" autoComplete="current-password" required minLength={12}/></label>
        <label>New password (at least 16 characters)<input className="filter" type="password" name="newPassword" autoComplete="new-password" required minLength={16}/></label>
        {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
        <button className="primary-btn" disabled={busy}>{busy?"Updating…":"Update password"}</button>
      </form>
    </section>
  </main>;
}
