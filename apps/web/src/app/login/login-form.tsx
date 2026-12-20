"use client";

import { FormEvent, useState } from "react";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const csrfResponse = await fetch(`${api}/auth/csrf`, { credentials:"include" });
      if (!csrfResponse.ok) throw new Error("Sign-in service is unavailable.");
      const {csrfToken} = await csrfResponse.json() as {csrfToken:string};
      const response = await fetch(`${api}/auth/login`, {
        method:"POST",
        credentials:"include",
        headers:{"content-type":"application/json","x-csrf-token":csrfToken},
        body:JSON.stringify({email,password}),
      });
      if (!response.ok) throw new Error(response.status===401?"Email or password is incorrect.":"Unable to sign in. Please try again.");
      window.location.assign("/admin");
    } catch (reason) {
      setError(reason instanceof Error?reason.message:"Unable to sign in.");
      setBusy(false);
    }
  }

  return (
    <main className="section" style={{maxWidth:560,margin:"0 auto",minHeight:"75vh"}}>
      <div className="eyebrow">Staff access</div><h1 style={{fontFamily:"var(--font-serif)",fontSize:48,fontWeight:500}}>Sign in</h1>
      <form onSubmit={submit} className="admin-panel" style={{display:"grid",gap:16}}>
        <label>Email<input className="filter" style={{width:"100%",marginTop:8}} type="email" autoComplete="username" required value={email} onChange={(event)=>setEmail(event.target.value)}/></label>
        <label>Password<input className="filter" style={{width:"100%",marginTop:8}} type="password" autoComplete="current-password" minLength={12} required value={password} onChange={(event)=>setPassword(event.target.value)}/></label>
        {error&&<p role="alert">{error}</p>}
        <button className="primary-btn" type="submit" disabled={busy}>{busy?"Signing in…":"Sign in securely"}</button>
      </form>
    </main>
  );
}
