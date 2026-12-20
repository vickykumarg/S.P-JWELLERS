export type PublicItem = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  description: string;
  metal: "GOLD" | "SILVER" | "PLATINUM";
  purity: string;
  grossWeight: string;
  netWeight: string;
  stoneWeight: string;
  stoneDetails?: string | null;
  onlineSaleEnabled?: boolean;
  displayPricePaise: string | null;
  priceType: "FIXED" | "INDICATIVE";
  category: { name: string; slug: string };
  brand: { name: string; slug: string } | null;
  images: { objectKey: string; alt: string; position: number }[];
  available: boolean;
};

export type PublicRate = {
  metal: "GOLD" | "SILVER" | "PLATINUM";
  purity: string;
  ratePaise: string;
  currency: string;
  unit: string;
  source: string;
  effectiveAt: string;
  createdAt: string;
};

export type PublicShop = {
  name: string | null;
  director: string | null;
  whatsappNumber: string | null;
  address: string | null;
  phone: string | null;
  hours: string | null;
};

export type PublicStore = {
  name: string;
  address: string;
  phone: string | null;
  openingHours: Record<string, unknown> | null;
  directionsUrl: string | null;
};
