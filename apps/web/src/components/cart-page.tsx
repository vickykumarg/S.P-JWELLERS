"use client";

import Link from "next/link";
import { Heart, Trash2 } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { useStorefront } from "./storefront-context";

function cartSubtotal(entries: ReturnType<typeof useStorefront>["cart"]): string | null {
  if (entries.some((entry) => entry.item.displayPricePaise === null)) return null;
  return entries.reduce((sum, entry) => sum + BigInt(entry.item.displayPricePaise!)*BigInt(entry.quantity), 0n).toString();
}

export function CartPage() {
  const { cart, ready, storageError, setCartQuantity, removeFromCart, toggleWishlist } = useStorefront();
  const subtotal = cartSubtotal(cart);

  if(!ready)return <div className="empty-state" aria-busy="true"><p>Loading your saved bag…</p></div>;
  if (cart.length===0) return <div className="empty-state cart-empty">
    {storageError&&<p className="storage-warning" role="alert">{storageError}</p>}
    <span className="eyebrow">Your bag</span><h1>Your bag is waiting.</h1><p>Explore the collection and add pieces you would like to ask the shop about.</p><Link className="primary-btn" href="/catalogue">Continue shopping</Link>
  </div>;

  return <div className="cart-layout">
    <div className="cart-lines">
      {cart.map(({item,quantity})=><article className="cart-line" key={item.id}>
        <Link className="cart-line-image" href={`/product/${item.slug}`}>{item.images[0]?<img src={item.images[0].objectKey} alt={item.images[0].alt}/>:<span className="image-placeholder">S.P Jwellers</span>}</Link>
        <div className="cart-line-details">
          <div className="eyebrow">{item.category.name}</div>
          <Link href={`/product/${item.slug}`}><h2>{item.name}</h2></Link>
          <p>SKU {item.sku} · {item.metal} · {item.purity} · {item.grossWeight} g gross</p>
          <strong>{formatPaise(item.displayPricePaise)}</strong><small>{item.priceType.toLowerCase()} unit price</small>
          <div className="cart-line-actions">
            <label>Quantity<input aria-label={`Quantity for ${item.name}`} type="number" min={1} max={99} step={1} value={quantity} onChange={(event) => {
              const next=Number(event.target.value);
              if(Number.isInteger(next)&&next>=1&&next<=99)setCartQuantity(item.id,next);
            }}/></label>
            <button type="button" className="cart-text-action" onClick={() => toggleWishlist(item)}><Heart size={15}/> Save to wishlist</button>
            <button type="button" className="cart-text-action" onClick={() => removeFromCart(item.id)}><Trash2 size={15}/> Remove</button>
          </div>
        </div>
        <strong className="cart-line-total">{item.displayPricePaise===null?"Price on request":formatPaise((BigInt(item.displayPricePaise)*BigInt(quantity)).toString())}</strong>
      </article>)}
      <Link className="text-link" href="/catalogue">Continue shopping</Link>
    </div>
    <aside className="cart-summary">
      <span className="eyebrow">Order summary</span><h2>Estimated total</h2>
      <div><span>Items ({cart.reduce((sum,entry)=>sum+entry.quantity,0)})</span><strong>{subtotal===null?"Price on request":formatPaise(subtotal)}</strong></div>
      <div><span>Discount</span><strong>Not available</strong></div>
      <div><span>Taxes and delivery</span><strong>Confirm with shop</strong></div>
      <div className="cart-summary-total"><span>Displayed subtotal</span><strong>{subtotal===null?"Price on request":formatPaise(subtotal)}</strong></div>
      <p>Displayed prices may be indicative. Taxes, delivery and final pricing are not calculated here. No order or payment is created from this bag.</p>
      <Link className="primary-btn cart-checkout-link" href="/checkout">Continue to guest checkout</Link>
      <Link className="secondary-btn cart-whatsapp-link" href="/checkout">Request these items</Link>
    </aside>
    {storageError&&<p className="storage-warning" role="alert">{storageError}</p>}
  </div>;
}
