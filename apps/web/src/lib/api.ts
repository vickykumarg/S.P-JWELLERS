import type { PublicItem, PublicRate, PublicShop, PublicStore } from "./catalog";

const apiBase = process.env.API_INTERNAL_URL ?? "http://localhost:4000/api/v1";

export type PublicItemQuery = {
  page?: number;
  limit?: number;
  category?: string;
  brand?: string;
  metal?: string;
  purity?: string;
  q?: string;
  sort?: "name" | "newest" | "price_asc" | "price_desc";
  minWeight?: string;
  maxWeight?: string;
  minPricePaise?: string;
  maxPricePaise?: string;
};

export async function getPublicItems(query: PublicItemQuery = {}): Promise<{
  data: PublicItem[];
  error: boolean;
  total: number;
  totalPages: number;
}> {
  try {
    const params = new URLSearchParams({ page: String(query.page ?? 1), limit: String(query.limit ?? 24) });
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && key !== "page" && key !== "limit") params.set(key, String(value));
    }
    const response = await fetch(`${apiBase}/public/items?${params}`, { cache: "no-store" });
    if (!response.ok) return { data: [], error: true, total: 0, totalPages: 0 };
    const result = await response.json() as { data: PublicItem[]; total: number; totalPages: number };
    return { data: result.data, error: false, total: result.total, totalPages: result.totalPages };
  } catch {
    return { data: [], error: true, total: 0, totalPages: 0 };
  }
}

export async function getPublicCategories(): Promise<{ data: { name: string; slug: string }[]; error: boolean }> {
  try {
    const response = await fetch(`${apiBase}/public/categories`, { cache: "no-store" });
    if (!response.ok) return { data: [], error: true };
    return { data: await response.json() as { name: string; slug: string }[], error: false };
  } catch {
    return { data: [], error: true };
  }
}

export async function getPublicItem(slug: string): Promise<{ data: PublicItem | null; error: boolean }> {
  try {
    const response = await fetch(`${apiBase}/public/items/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (response.status === 404) return { data: null, error: false };
    if (!response.ok) return { data: null, error: true };
    return { data: await response.json() as PublicItem, error: false };
  } catch {
    return { data: null, error: true };
  }
}

export async function getCurrentRates(): Promise<{ data: PublicRate[]; error: boolean }> {
  try {
    const response = await fetch(`${apiBase}/public/rates/current`, { cache: "no-store" });
    if (!response.ok) return { data: [], error: true };
    const result = await response.json() as { data: PublicRate[] };
    return { data: result.data, error: false };
  } catch {
    return { data: [], error: true };
  }
}

export async function getPublicShop(): Promise<{ data: PublicShop | null; error: boolean }> {
  try {
    const response = await fetch(`${apiBase}/public/shop`, { cache: "no-store" });
    if (!response.ok) return { data: null, error: true };
    return { data: await response.json() as PublicShop, error: false };
  } catch {
    return { data: null, error: true };
  }
}

export async function getPublicStores(): Promise<{ data: PublicStore[]; error: boolean }> {
  try {
    const response = await fetch(`${apiBase}/public/stores`, { cache: "no-store" });
    if (!response.ok) return { data: [], error: true };
    return { data: await response.json() as PublicStore[], error: false };
  } catch {
    return { data: [], error: true };
  }
}
