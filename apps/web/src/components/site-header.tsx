"use client";

import { Heart, Menu, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useStorefront } from "./storefront-context";

const collections = [
  { label: "Shop all jewellery", href: "/catalogue" },
  { label: "Wedding edit", href: "/collections/wedding" },
  { label: "Gold rates", href: "/rates" },
  { label: "Our story", href: "/about" },
];

export function SiteHeader() {
  const { cartCount, wishlist } = useStorefront();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wishlistLabel=wishlist.length===1?"item":"items";
  const cartLabel=cartCount===1?"item":"items";

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    if (!search.trim()) {
      event.preventDefault();
      setSearchOpen(true);
    }
  }

  return <div className="storefront-header">
    <div className="announcement-bar">
      Shop-published rates and product prices are indicative; confirm final details with the store.
    </div>
    <header className="site-header">
      <button className="icon-btn mobile-menu-toggle" type="button" aria-label={mobileOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>
        {mobileOpen ? <X size={20}/> : <Menu size={20}/>}
      </button>
      <Link className="brand" href="/" aria-label="S.P Jwellers home">S.P <span>JWELLERS</span></Link>
      <nav className="nav desktop-nav" aria-label="Main navigation">
        <Link href="/catalogue?sort=newest">New arrivals</Link>
        <details className="nav-dropdown">
          <summary>Jewellery</summary>
          <div className="nav-dropdown-menu">{collections.slice(0, 2).map((entry) => <Link key={entry.href} href={entry.href}>{entry.label}</Link>)}</div>
        </details>
        <Link href="/collections">Collections</Link>
        <Link href="/custom-order">Custom order</Link>
        <Link href="/rates">Gold rates</Link>
        <Link href="/about">Our story</Link>
      </nav>
      <div className="header-actions">
        <button className="icon-btn" type="button" aria-label={searchOpen ? "Close search" : "Search jewellery"} aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}><Search size={18}/></button>
        <Link className="icon-btn header-count-link" aria-label={`Wishlist, ${wishlist.length} ${wishlistLabel}`} href="/wishlist"><Heart size={18}/>{wishlist.length > 0&&<span className="count-badge">{wishlist.length}</span>}</Link>
        <Link className="icon-btn header-count-link" aria-label={`Shopping bag, ${cartCount} ${cartLabel}`} href="/cart"><ShoppingBag size={18}/>{cartCount > 0&&<span className="count-badge">{cartCount}</span>}</Link>
      </div>
    </header>
    {searchOpen&&<form className="header-search" action="/catalogue" onSubmit={submitSearch}>
      <Search size={17}/>
      <input autoFocus aria-label="Search products" name="q" placeholder="Search by jewellery name or SKU" value={search} onChange={(event) => setSearch(event.target.value)}/>
      <button className="text-link" type="submit">Search</button>
    </form>}
    {mobileOpen&&<nav className="mobile-nav" aria-label="Mobile navigation">
      <Link href="/catalogue" onClick={() => setMobileOpen(false)}>Shop all jewellery</Link>
      {collections.map((entry) => <Link key={entry.href} href={entry.href} onClick={() => setMobileOpen(false)}>{entry.label}</Link>)}
      <Link href="/custom-order" onClick={() => setMobileOpen(false)}>Custom jewellery enquiry</Link>
      <Link href="/stores" onClick={() => setMobileOpen(false)}>Store locator</Link>
      <Link href="/contact" onClick={() => setMobileOpen(false)}>Contact</Link>
    </nav>}
  </div>;
}
