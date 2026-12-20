"use client";

import { useEffect, useMemo, useState } from "react";
import type { PublicItem } from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
type Category = { name: string; slug: string };
type Brand = { name: string; slug: string };

function priceToPaise(value: string): { paise: string | null; error: boolean } {
  const cleaned = value.trim();
  if (!cleaned) return { paise: null, error: false };
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return { paise: null, error: true };
  return { paise: (BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0")).toString(), error: false };
}

export function CatalogueGrid({
  initialCategory,
  initialSearch = "",
  initialSort = "name",
}:{
  initialCategory: string;
  initialSearch?: string;
  initialSort?: string;
}) {
  const [items, setItems] = useState<PublicItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [category, setCategory] = useState(initialCategory);
  const [metal, setMetal] = useState("");
  const [brand, setBrand] = useState("");
  const [purity, setPurity] = useState("");
  const [search, setSearch] = useState(initialSearch);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState(false);
  const [retry, setRetry] = useState(0);

  const minPriceValue = useMemo(() => priceToPaise(minPrice), [minPrice]);
  const maxPriceValue = useMemo(() => priceToPaise(maxPrice), [maxPrice]);
  const priceRangeError = minPriceValue.error || maxPriceValue.error
    ? "Enter a valid price in rupees (for example, 15000 or 15000.50)."
    : minPriceValue.paise && maxPriceValue.paise && BigInt(minPriceValue.paise) > BigInt(maxPriceValue.paise)
      ? "Minimum price must not exceed maximum price."
      : "";

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      fetch(`${apiBase}/public/categories`, { signal: controller.signal }),
      fetch(`${apiBase}/public/brands`, { signal: controller.signal }),
    ]).then(async ([categoryResponse, brandResponse]) => {
      if (!categoryResponse.ok || !brandResponse.ok) throw new Error("Catalogue filters unavailable");
      setCategories(await categoryResponse.json() as Category[]);
      setBrands(await brandResponse.json() as Brand[]);
      setFilterError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setFilterError(true);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (priceRangeError) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: "24", sort });
      if (search.trim()) params.set("q", search.trim());
      if (category) params.set("category", category);
      if (metal) params.set("metal", metal);
      if (brand) params.set("brand", brand);
      if (purity) params.set("purity", purity);
      if (minPriceValue.paise) params.set("minPricePaise", minPriceValue.paise);
      if (maxPriceValue.paise) params.set("maxPricePaise", maxPriceValue.paise);
      try {
        const response = await fetch(`${apiBase}/public/items?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Catalogue request failed");
        const result = await response.json() as { data: PublicItem[]; total: number; totalPages: number };
        setItems(result.data);
        setTotal(result.total);
        setTotalPages(result.totalPages);
      } catch {
        if (!controller.signal.aborted) setError("We couldn’t load the collection. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [brand, category, maxPriceValue.paise, metal, minPriceValue.paise, page, priceRangeError, purity, retry, search, sort]);

  function clearFilters() {
    setCategory("");
    setMetal("");
    setBrand("");
    setPurity("");
    setSearch("");
    setMinPrice("");
    setMaxPrice("");
    setSort("name");
    setPage(1);
  }

  return <>
    <div className="catalogue-controls">
      <div className="catalog-filter-grid" aria-label="Catalogue filters">
        <label>Search<input className="filter" aria-label="Search jewellery" placeholder="Name or SKU" value={search} onChange={(event) => {setSearch(event.target.value);setPage(1);}}/></label>
        <label>Category / type<select className="filter" aria-label="Filter by category" value={category} onChange={(event) => {setCategory(event.target.value);setPage(1);}}><option value="">All categories</option>{categories.map((entry)=><option key={entry.slug} value={entry.slug}>{entry.name}</option>)}</select></label>
        <label>Material<select className="filter" aria-label="Filter by material" value={metal} onChange={(event) => {setMetal(event.target.value);setPage(1);}}><option value="">All materials</option><option value="GOLD">Gold</option><option value="SILVER">Silver</option><option value="PLATINUM">Platinum</option></select></label>
        <label>Purity<select className="filter" aria-label="Filter by purity" value={purity} onChange={(event) => {setPurity(event.target.value);setPage(1);}}><option value="">All purities</option>{["24K","22K","18K","925"].map((value)=><option key={value}>{value}</option>)}</select></label>
        <label>Brand<select className="filter" aria-label="Filter by brand" value={brand} onChange={(event) => {setBrand(event.target.value);setPage(1);}}><option value="">All brands</option>{brands.map((entry)=><option key={entry.slug} value={entry.slug}>{entry.name}</option>)}</select></label>
        <label>Minimum price<input className="filter" aria-label="Minimum price in rupees" type="number" min="0" step="0.01" value={minPrice} onChange={(event) => {setMinPrice(event.target.value);setPage(1);}} placeholder="₹ min"/></label>
        <label>Maximum price<input className="filter" aria-label="Maximum price in rupees" type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => {setMaxPrice(event.target.value);setPage(1);}} placeholder="₹ max"/></label>
        <label>Sort by<select className="filter" aria-label="Sort products" value={sort} onChange={(event) => {setSort(event.target.value);setPage(1);}}><option value="name">Name</option><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></label>
      </div>
      <button className="text-link clear-filters" type="button" onClick={clearFilters}>Clear filters</button>
    </div>
    {filterError&&<p className="filter-note" role="status">Some filter choices could not be loaded. Search, price, metal and purity filters are still available.</p>}
    {priceRangeError&&<p role="alert" className="catalogue-error">{priceRangeError}</p>}
    {!priceRangeError&&<div className="catalogue-results-heading"><p aria-live="polite">{loading?"Finding pieces…":`${total} ${total===1?"piece":"pieces"} found`}</p><span>Prices shown are subject to confirmation by the shop.</span></div>}
    {!priceRangeError&&error&&<p role="alert" className="catalogue-error">{error} <button className="text-link" type="button" onClick={() => setRetry((value) => value+1)}>Try again</button></p>}
    {!priceRangeError&&loading&&<div className="product-grid home-product-grid" aria-label="Loading products">{Array.from({length:8},(_,index)=><div className="product-skeleton" key={index}><div/><span/><span/></div>)}</div>}
    {!priceRangeError&&!loading&&!error&&items.length===0&&<div className="empty-state"><span className="eyebrow">Nothing matched</span><h2>Try a different search.</h2><p>Adjust your filters or clear them to browse the full collection.</p><button className="secondary-btn" type="button" onClick={clearFilters}>Clear filters</button></div>}
    {!priceRangeError&&!loading&&!error&&items.length>0&&<div className="product-grid home-product-grid">{items.map((item)=><ProductCard item={item} key={item.id}/>)}</div>}
    {!priceRangeError&&!loading&&!error&&totalPages>1&&<nav className="pagination" aria-label="Catalogue pages"><button className="secondary-btn" disabled={page<=1} onClick={() => setPage(page-1)}>Previous</button><span>Page {page} of {totalPages}</span><button className="secondary-btn" disabled={page>=totalPages} onClick={() => setPage(page+1)}>Next</button></nav>}
  </>;
}
