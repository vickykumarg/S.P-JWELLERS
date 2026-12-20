"use client";

import { Eye, Heart, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { PublicItem } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";
import { useStorefront } from "./storefront-context";

export function ProductCard({ item }: { item: PublicItem }) {
  const { addToCart, isWishlisted, toggleWishlist, ready } = useStorefront();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [status, setStatus] = useState("");
  const wishlisted = isWishlisted(item.id);

  function addItem() {
    addToCart(item);
    setStatus(`${item.name} added to your bag.`);
  }

  return <>
    <article className="product-card premium-product-card">
      <div className="product-image">
        <Link href={`/product/${item.slug}`} tabIndex={-1} aria-hidden="true">
          {item.images[0]
            ? <img src={item.images[0].objectKey} alt={item.images[0].alt}/>
            : <span className="image-placeholder">S.P Jwellers</span>}
        </Link>
        <button className={`product-icon-action ${wishlisted ? "is-active" : ""}`} type="button" aria-label={wishlisted ? `Remove ${item.name} from wishlist` : `Add ${item.name} to wishlist`} onClick={() => toggleWishlist(item)} disabled={!ready}><Heart size={17} fill={wishlisted ? "currentColor" : "none"}/></button>
        <div className="product-hover-actions">
          <button type="button" onClick={() => setQuickViewOpen(true)}><Eye size={15}/> Quick view</button>
          <button type="button" onClick={addItem} disabled={!ready}><ShoppingBag size={15}/> Add to bag</button>
        </div>
      </div>
      <div className="product-info">
        <Link className="product-card-title" href={`/product/${item.slug}`}><h3>{item.name}</h3></Link>
        <div className="product-meta"><span>{item.category.name} · {item.purity}</span><strong>{formatPaise(item.displayPricePaise)}</strong></div>
        <span className="product-weight">{item.grossWeight} g gross weight · {item.priceType.toLowerCase()} price</span>
        {status&&<span className="product-card-status" role="status">{status}</span>}
      </div>
    </article>
    {quickViewOpen&&<div className="quick-view-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickViewOpen(false); }}>
      <section className="quick-view-dialog" role="dialog" aria-modal="true" aria-labelledby={`quick-view-${item.id}`}>
        <button className="quick-view-close" type="button" aria-label="Close quick view" onClick={() => setQuickViewOpen(false)}><X size={20}/></button>
        <div className="quick-view-image">{item.images[0]&&<img src={item.images[0].objectKey} alt={item.images[0].alt}/>}</div>
        <div className="quick-view-copy">
          <span className="eyebrow">{item.category.name}</span>
          <h2 id={`quick-view-${item.id}`}>{item.name}</h2>
          <p>SKU {item.sku} · {item.metal} · {item.purity}</p>
          <strong>{formatPaise(item.displayPricePaise)}</strong>
          <p>{item.description||"Contact the shop for product details and current availability."}</p>
          <div className="quick-view-actions"><button className="primary-btn" type="button" onClick={addItem} disabled={!ready}>Add to bag</button><Link className="secondary-btn" href={`/product/${item.slug}`}>View details</Link></div>
          {status&&<p role="status">{status}</p>}
        </div>
      </section>
    </div>}
  </>;
}
