"use client";

import { useState } from "react";
import { searchBluff } from "./api";
import { Category, InputMode, Offer } from "./types";

const TRUSTED_BY_CATEGORY: Record<Category, string[]> = {
  ecom: ["Amazon", "Flipkart"],
  qcom: ["Blinkit", "Zepto"],
  food: ["Swiggy", "Zomato"],
  travel: ["MakeMyTrip", "Ixigo"],
  ticket: ["BookMyShow", "Paytm Insider"],
};

export type ExtendedOffer = Offer & {
  providerNumber: number;
  pickupTime?: string;
  dropTime?: string;
  transportMode?: "car" | "auto" | "bike";
  deliveryTime?: string;
};

export type ItemComparison = {
  id: string;
  baseItem: string;
  item: string;
  category: Category;
  offers: ExtendedOffer[];
};

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function toSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function detectCategory(item: string): Category {
  const text = item.toLowerCase();
  if (/(ticket|concert|match|movie|event|show|ipl|cricket)/.test(text)) return "ticket";
  if (/(flight|hotel|trip|travel|train|bus|cab|taxi|auto|bike|airport|commute)/.test(text)) return "travel";
  if (/(pizza|biryani|food|restaurant|meal|burger|dinner|dosa|idli|thali)/.test(text)) return "food";
  if (/(milk|bread|grocery|daily|quick|eggs|vegetables|veggies|fruits|snacks)/.test(text)) return "qcom";
  return "ecom";
}

function splitItems(value: string): string[] {
  return value.split(/,|\+|\band\b|\//gi).map(s => s.trim()).filter(s => s.length > 1);
}

function generateExtensions(offer: Offer, category: Category): Partial<ExtendedOffer> {
  if (category === "travel") {
    return {
      pickupTime: `in ${4 + (hashString(offer.id) % 8)} mins`,
      dropTime: `${20 + (hashString(offer.appName) % 20)} mins`,
      transportMode: (["car", "auto", "bike"] as const)[hashString(offer.id + offer.appName) % 3],
    };
  }
  if (category === "food") {
    return { deliveryTime: `${18 + (hashString(offer.id) % 25)} mins` };
  }
  return {};
}

export function useSearch() {
  const [comparisons, setComparisons] = useState<ItemComparison[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function runSearch(query: string, category: Category | null, mode: InputMode) {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const items = splitItems(query);
      const effectiveItems = items.length ? items : [query.trim()];

      const tasks = effectiveItems.map(async (item, index) => {
        const detectedCategory = category ?? detectCategory(item);
        const itemId = `${toSlug(item)}-${index}`;

        const response = await searchBluff({
          query: item,
          category: detectedCategory,
          mode,
          userContext: {
            prefersFastDelivery: true,
            priceSensitive: true,
            trustedBrands: TRUSTED_BY_CATEGORY[detectedCategory],
          },
        });

        const offers: ExtendedOffer[] = response.offers.map((offer, offerIndex) => ({
          ...offer,
          ...generateExtensions(offer, detectedCategory),
          id: `${itemId}-${offer.id}`,
          title: item,
          providerNumber: offerIndex + 1,
        }));

        return { id: itemId, baseItem: item, item, category: detectedCategory, offers } as ItemComparison;
      });

      const results = await Promise.all(tasks);
      setComparisons(results);
    } catch {
      setError("Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setComparisons([]);
    setHasSearched(false);
    setError(null);
  }

  return { comparisons, loading, error, hasSearched, runSearch, reset };
}
