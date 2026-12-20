"use client";

import Link from "next/link";
import { ProductCard } from "./product-card";
import { useStorefront } from "./storefront-context";

export function WishlistPage() {
  const { wishlist, ready, removeFromWishlist, storageError } = useStorefront();
  if(!ready)return <div className="empty-state" aria-busy="true"><p>Loading your saved pieces…</p></div>;
  if(wishlist.length===0)return <div className="empty-state">{storageError&&<p className="storage-warning" role="alert">{storageError}</p>}<span className="eyebrow">Your saved pieces</span><h1>Your wishlist is empty.</h1><p>Save pieces as you browse and return to them here.</p><Link className="primary-btn" href="/catalogue">Explore jewellery</Link></div>;
  return <div className="wishlist-page">
    <div className="product-grid home-product-grid">{wishlist.map((item)=><div className="wishlist-item" key={item.id}><ProductCard item={item}/><button className="wishlist-remove" type="button" onClick={() => removeFromWishlist(item.id)}>Remove from wishlist</button></div>)}</div>
    {storageError&&<p className="storage-warning" role="alert">{storageError}</p>}
  </div>;
}
