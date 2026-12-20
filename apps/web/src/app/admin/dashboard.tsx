"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type User = { id: string; email: string; name: string; permissions: string[] };
type Item = { id: string; sku: string; name: string; metal: string; purity: string; grossWeight: string; websiteVisible: boolean };
type Stock = { id: string; name: string; sku: string; balance: string };
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export function AdminDashboard() {
  const [user, setUser] = useState<User|null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [stock, setStock] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await fetch(`${api}/auth/me`, { credentials: "include" });
        if (session.status === 401) {
          if (active) setLoading(false);
          return;
        }
        if (!session.ok) throw new Error("Could not verify the current session.");
        const currentUser = await session.json() as User;
        const [itemResponse, stockResponse] = await Promise.all([
          currentUser.permissions.includes("item.read") ? fetch(`${api}/items?limit=100`, { credentials: "include" }) : Promise.resolve(null),
          currentUser.permissions.includes("stock.read") ? fetch(`${api}/stock`, { credentials: "include" }) : Promise.resolve(null),
        ]);
        if (itemResponse && !itemResponse.ok) throw new Error("Could not load catalogue records.");
        if (stockResponse && !stockResponse.ok) throw new Error("Could not load stock balances.");
        const itemResult = itemResponse ? await itemResponse.json() as {data:Item[]} : {data:[]};
        const stockResult = stockResponse ? await stockResponse.json() as {data:Stock[]} : {data:[]};
        if (active) {
          setUser(currentUser);
          setItems(itemResult.data);
          setStock(stockResult.data);
        }
      } catch {
        if (active) setError("The dashboard could not load. Check the API connection and try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function logout() {
    const csrf = await fetch(`${api}/auth/csrf`, { credentials: "include" });
    if (!csrf.ok) { setError("Could not prepare a secure sign-out request."); return; }
    const {csrfToken} = await csrf.json() as {csrfToken:string};
    const response = await fetch(`${api}/auth/logout`, { method:"POST", credentials:"include", headers:{"x-csrf-token":csrfToken} });
    if (!response.ok) { setError("Sign out failed. Please retry."); return; }
    window.location.href = "/login";
  }

  if (loading) return <main className="section"><p role="status">Loading your workspace…</p></main>;
  if (!user) return <main className="section"><h1>Staff sign-in required</h1><p>Sign in with an authorized account to open the operations dashboard.</p><Link className="primary-btn" href="/login">Sign in</Link></main>;

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-logo">Aurelia Admin</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          <Link href="/admin" className="active">Dashboard</Link>
          {user.permissions.includes("item.read")&&<Link href="/admin/items">Items</Link>}
          {user.permissions.includes("stock.read")&&<Link href="/admin/stock">Stock</Link>}
          {user.permissions.includes("rate.read")&&<Link href="/admin/rates">Rates</Link>}
          {user.permissions.includes("customer.read")&&<Link href="/admin/customers">Customers</Link>}
          {user.permissions.includes("user.manage")&&<Link href="/admin/users">Users</Link>}
          <Link href="/admin/security">Security</Link>
        </nav>
      </aside>
      <section className="admin-main">
        <div className="admin-top"><div><small style={{color:"#777"}}>Signed in as {user.email}</small><h1>Welcome, {user.name}</h1></div><button className="secondary-btn" onClick={logout}>Sign out</button></div>
        {error&&<p role="alert">{error}</p>}
        <div className="stats">
          {user.permissions.includes("item.read")&&<div className="stat"><small>Active catalogue items</small><strong>{items.length}</strong></div>}
          {user.permissions.includes("stock.read")&&<div className="stat"><small>Tracked stock items</small><strong>{stock.length}</strong></div>}
          <div className="stat"><small>Access role</small><strong style={{fontSize:17}}>{user.permissions.includes("settings.manage")?"Owner/Admin":user.permissions.includes("invoice.create")?"Operations":"Staff"}</strong></div>
        </div>
        {user.permissions.includes("item.read")&&<div className="admin-panel"><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}><h2 style={{fontFamily:"var(--font-serif)",fontSize:24,margin:0}}>Catalogue</h2><Link className="secondary-btn" href="/admin/items" style={{height:38}}>Manage items</Link></div>
          <table className="admin-table"><thead><tr><th>Item</th><th>SKU</th><th>Metal</th><th>Weight</th><th>Website</th></tr></thead><tbody>{items.slice(0,8).map((item)=><tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.sku}</td><td>{item.metal} {item.purity}</td><td>{item.grossWeight} g</td><td><span className="status">{item.websiteVisible?"Published":"Hidden"}</span></td></tr>)}</tbody></table>
          {items.length===0&&<p>No products are in the catalogue yet.</p>}
        </div>}
      </section>
    </main>
  );
}
