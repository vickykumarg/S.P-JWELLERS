"use client";

import { Heart, ShoppingBag, ZoomIn, ZoomOut, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicItem } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";
import { useStorefront } from "./storefront-context";

export function ProductDetailContent({ item }: { item: PublicItem }) {
  const { addToCart, isWishlisted, toggleWishlist, recordRecentlyViewed, ready } = useStorefront();
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [status, setStatus] = useState("");
  const recordedItemId = useRef<string|null>(null);
  const currentImage = item.images[selectedImage];
  const wishlisted = isWishlisted(item.id);

  useEffect(() => {
    if(ready&&recordedItemId.current!==item.id){
      recordRecentlyViewed(item);
      recordedItemId.current=item.id;
    }
  }, [item, recordRecentlyViewed, ready]);

  function addItem() {
    addToCart(item, quantity);
    setStatus(`${item.name} added to your bag.`);
  }

  return <>
    <div className="product-gallery">
      <div className="product-gallery-main">
        {currentImage
          ? <img src={currentImage.objectKey} alt={currentImage.alt} onClick={() => setZoomOpen(true)}/>
          : <div className="image-placeholder">Image not available</div>}
        {currentImage&&<button className="gallery-zoom" type="button" aria-label="Zoom product image" onClick={() => setZoomOpen(true)}><ZoomIn size={18}/></button>}
      </div>
      {item.images.length>1&&<div className="product-thumbnails" aria-label="Product images">
        {item.images.map((image,index)=><button type="button" key={`${image.objectKey}-${index}`} className={index===selectedImage?"is-selected":""} aria-label={`View image ${index+1}`} onClick={() => setSelectedImage(index)}><img src={image.objectKey} alt={image.alt}/></button>)}
      </div>}
    </div>
    <div className="product-purchase-panel">
      <div className="eyebrow">{item.category.name}</div>
      <h1>{item.name}</h1>
      <div className="product-sku">SKU {item.sku}</div>
      <div className="detail-price"><strong>{formatPaise(item.displayPricePaise)}</strong><small>{item.priceType.toLowerCase()} price</small></div>
      <p className="product-availability"><span className={item.available?"availability-dot":"availability-dot is-unavailable"}/>{item.available?"Shown as available to enquire":"Please ask the shop to confirm availability"}</p>
      <p className="product-description">{item.description||"Contact the shop for additional product details."}</p>
      <div className="product-specification-list">
        <div><span>Metal</span><strong>{item.metal}</strong></div>
        <div><span>Purity</span><strong>{item.purity}</strong></div>
        <div><span>Gross weight</span><strong>{item.grossWeight} g</strong></div>
        <div><span>Net weight</span><strong>{item.netWeight} g</strong></div>
        {Number(item.stoneWeight)>0&&<div><span>Stone weight</span><strong>{item.stoneWeight} g</strong></div>}
        {item.stoneDetails&&<div className="specification-wide"><span>Stone details</span><strong>{item.stoneDetails}</strong></div>}
        {item.brand&&<div><span>Brand</span><strong>{item.brand.name}</strong></div>}
      </div>
      <p className="product-price-note">Displayed amount is {item.priceType.toLowerCase()}. Final price, applicable taxes and availability must be confirmed by the shop.</p>
      <div className="product-buy-row">
        <label className="quantity-control">Qty<input aria-label="Quantity" type="number" min={1} max={20} step={1} value={quantity} onChange={(event) => setQuantity(Math.min(20,Math.max(1,Number(event.target.value)||1)))}/></label>
        <button className="primary-btn" type="button" onClick={addItem} disabled={!ready}><ShoppingBag size={16}/> Add to bag</button>
        <button className={`wishlist-action ${wishlisted?"is-active":""}`} type="button" aria-label={wishlisted?"Remove from wishlist":"Add to wishlist"} onClick={() => toggleWishlist(item)} disabled={!ready}><Heart size={18} fill={wishlisted?"currentColor":"none"}/></button>
      </div>
      {status&&<p role="status" className="product-action-status">{status}</p>}
      <div className="product-service-notes">
        <details><summary>Delivery and pickup</summary><p>Delivery coverage and timelines are not published. Contact the shop to confirm delivery or pickup arrangements.</p></details>
        <details><summary>Returns and exchanges</summary><p>Return and exchange terms have not been published. Please confirm the shop&apos;s current policy before purchase.</p></details>
      </div>
    </div>
    {zoomOpen&&currentImage&&<div className="image-zoom-backdrop" role="presentation" onMouseDown={(event) => {if(event.target===event.currentTarget)setZoomOpen(false);}} onKeyDown={(event) => {if(event.key==="Escape")setZoomOpen(false);}}>
      <div className="image-zoom-dialog" role="dialog" aria-modal="true" aria-label={`Zoomed image of ${item.name}`}>
        <button type="button" className="image-zoom-close" aria-label="Close zoom" onClick={() => setZoomOpen(false)}><X size={20}/></button>
        <img src={currentImage.objectKey} alt={currentImage.alt} onClick={() => setZoomOpen(false)}/>
        <span><ZoomOut size={15}/> Select image or close button to dismiss</span>
      </div>
    </div>}
  </>;
}

export function RecentlyViewed({ currentItemId }: { currentItemId: string }) {
  const { recentlyViewed } = useStorefront();
  const items = recentlyViewed.filter((item) => item.id !== currentItemId);
  if (items.length===0) return null;
  return <section className="section section-light">
    <div className="section-head"><div><div className="eyebrow">Your browsing</div><h2>Recently viewed</h2></div></div>
    <div className="product-grid home-product-grid">{items.map((item)=><Link className="recent-view-card" href={`/product/${item.slug}`} key={item.id}>
      <div className="product-image">{item.images[0]?<img src={item.images[0].objectKey} alt={item.images[0].alt}/>:<div className="image-placeholder">S.P Jwellers</div>}</div><div className="product-info"><h3>{item.name}</h3><div className="product-meta"><span>{item.category.name} · {item.purity}</span><strong>{formatPaise(item.displayPricePaise)}</strong></div></div>
    </Link>)}</div>
  </section>;
}
