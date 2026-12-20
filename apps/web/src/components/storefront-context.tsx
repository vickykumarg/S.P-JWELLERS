"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import type { PublicItem } from "@/lib/catalog";

export type CartEntry = { item: PublicItem; quantity: number };

type StorefrontValue = {
  cart: CartEntry[];
  wishlist: PublicItem[];
  recentlyViewed: PublicItem[];
  cartCount: number;
  ready: boolean;
  storageError: string;
  addToCart: (item: PublicItem, quantity?: number) => void;
  setCartQuantity: (itemId: string, quantity: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  toggleWishlist: (item: PublicItem) => void;
  removeFromWishlist: (itemId: string) => void;
  isWishlisted: (itemId: string) => boolean;
  recordRecentlyViewed: (item: PublicItem) => void;
};

const StorefrontContext = createContext<StorefrontValue | null>(null);
const CART_KEY = "aurelia.guest-cart.v1";
const WISHLIST_KEY = "aurelia.wishlist.v1";
const RECENT_KEY = "aurelia.recently-viewed.v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPublicItem(value: unknown): value is PublicItem {
  if (!isRecord(value) || !isRecord(value.category) || !Array.isArray(value.images)) return false;
  const requiredStrings = ["id","sku","slug","name","description","metal","purity","grossWeight","netWeight","stoneWeight","priceType"];
  if (!requiredStrings.every((key) => typeof value[key] === "string")
    || typeof value.category.name !== "string"
    || typeof value.category.slug !== "string"
    || (value.displayPricePaise !== null && typeof value.displayPricePaise !== "string")
    || typeof value.available !== "boolean") return false;
  if (value.brand !== null && (!isRecord(value.brand) || typeof value.brand.name !== "string" || typeof value.brand.slug !== "string")) return false;
  return value.images.every((image) => isRecord(image)
    && typeof image.objectKey === "string"
    && typeof image.alt === "string"
    && typeof image.position === "number");
}

function readItemList(key: string): PublicItem[] {
  const raw = window.localStorage.getItem(key);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Saved storefront data has an invalid format.");
  const items=parsed.filter(isPublicItem);
  if(items.length!==parsed.length)throw new Error("Some saved wishlist data is invalid. Remove those items and add them again.");
  return items;
}

function readCart(): CartEntry[] {
  const raw = window.localStorage.getItem(CART_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Saved cart data has an invalid format.");
  const entries=parsed.filter((entry): entry is CartEntry =>
    isRecord(entry) && isPublicItem(entry.item)
    && typeof entry.quantity === "number" && Number.isInteger(entry.quantity)
    && entry.quantity >= 1 && entry.quantity <= 99,
  );
  if(entries.length!==parsed.length)throw new Error("Some saved cart data is invalid. Clear the affected items and add them again.");
  return entries;
}

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<PublicItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<PublicItem[]>([]);
  const [storageError, setStorageError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const frame=window.requestAnimationFrame(() => {
      try {
        setCart(readCart());
        setWishlist(readItemList(WISHLIST_KEY));
        setRecentlyViewed(readItemList(RECENT_KEY));
      } catch (error) {
        setStorageError(error instanceof Error ? error.message : "Saved storefront data could not be loaded.");
      } finally {
        setReady(true);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function persist<T>(key: string, value: T, update: (next: T) => void) {
    update(value);
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      setStorageError("");
    } catch {
      setStorageError("Your browser could not save these changes. They may not persist after you leave this page.");
    }
  }

  function addToCart(item: PublicItem, quantity = 1) {
    const safeQuantity = Math.min(99, Math.max(1, Math.trunc(quantity)));
    const existing = cart.find((entry) => entry.item.id === item.id);
    const next = existing
      ? cart.map((entry) => entry.item.id === item.id
        ? { item, quantity: Math.min(99, entry.quantity + safeQuantity) }
        : entry)
      : [...cart, { item, quantity: safeQuantity }];
    persist(CART_KEY, next, setCart);
  }

  function setCartQuantity(itemId: string, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
    persist(CART_KEY, cart.map((entry) => entry.item.id === itemId ? { ...entry, quantity } : entry), setCart);
  }

  function removeFromCart(itemId: string) {
    persist(CART_KEY, cart.filter((entry) => entry.item.id !== itemId), setCart);
  }

  function clearCart() {
    persist(CART_KEY, [], setCart);
  }

  function toggleWishlist(item: PublicItem) {
    const exists = wishlist.some((entry) => entry.id === item.id);
    const next = exists ? wishlist.filter((entry) => entry.id !== item.id) : [item, ...wishlist];
    persist(WISHLIST_KEY, next, setWishlist);
  }

  function removeFromWishlist(itemId: string) {
    persist(WISHLIST_KEY, wishlist.filter((item) => item.id !== itemId), setWishlist);
  }

  function isWishlisted(itemId: string) {
    return wishlist.some((item) => item.id === itemId);
  }

  function recordRecentlyViewed(item: PublicItem) {
    const next = [item, ...recentlyViewed.filter((entry) => entry.id !== item.id)].slice(0, 6);
    persist(RECENT_KEY, next, setRecentlyViewed);
  }

  const value:StorefrontValue = {
    cart,
    wishlist,
    recentlyViewed,
    cartCount: cart.reduce((total, entry) => total + entry.quantity, 0),
    ready,
    storageError,
    addToCart,
    setCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    removeFromWishlist,
    isWishlisted,
    recordRecentlyViewed,
  };

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>;
}

export function useStorefront() {
  const context = useContext(StorefrontContext);
  if (!context) throw new Error("useStorefront must be used inside StorefrontProvider.");
  return context;
}
