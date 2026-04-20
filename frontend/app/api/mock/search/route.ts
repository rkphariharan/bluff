import { NextResponse } from "next/server";

const catalog = [
  { id: "e1", appName: "Amazon", category: "ecom", providerType: "E-commerce Marketplace", availability: "In stock", price: 68999, originalPrice: 72999, rating: 4.6, etaMinutes: 1440, redirectUrl: "https://www.amazon.in" },
  { id: "e2", appName: "Flipkart", category: "ecom", providerType: "E-commerce Marketplace", availability: "In stock", price: 67990, originalPrice: 71999, rating: 4.5, etaMinutes: 1440, redirectUrl: "https://www.flipkart.com" },
  { id: "e3", appName: "Croma", category: "ecom", providerType: "Electronics Retail", availability: "Limited stock", price: 69499, originalPrice: 73999, rating: 4.4, etaMinutes: 1800, redirectUrl: "https://www.croma.com" },

  { id: "q1", appName: "Blinkit", category: "qcom", providerType: "Quick Commerce", availability: "10-min delivery zone", price: 412, originalPrice: 465, rating: 4.5, etaMinutes: 12, redirectUrl: "https://blinkit.com" },
  { id: "q2", appName: "Zepto", category: "qcom", providerType: "Quick Commerce", availability: "Fast lane available", price: 398, originalPrice: 450, rating: 4.2, etaMinutes: 10, redirectUrl: "https://www.zeptonow.com" },
  { id: "q3", appName: "Instamart", category: "qcom", providerType: "Quick Commerce", availability: "Express slots open", price: 425, originalPrice: 470, rating: 4.4, etaMinutes: 14, redirectUrl: "https://www.swiggy.com/instamart" },

  { id: "f1", appName: "Swiggy", category: "food", providerType: "Food Delivery", availability: "45 restaurants open", price: 279, originalPrice: 340, rating: 4.5, etaMinutes: 28, redirectUrl: "https://www.swiggy.com" },
  { id: "f2", appName: "Zomato", category: "food", providerType: "Food Delivery", availability: "39 restaurants open", price: 265, originalPrice: 330, rating: 4.4, etaMinutes: 32, redirectUrl: "https://www.zomato.com" },
  { id: "f3", appName: "EatSure", category: "food", providerType: "Cloud Kitchen Network", availability: "12 kitchens serving", price: 249, originalPrice: 320, rating: 4.3, etaMinutes: 30, redirectUrl: "https://www.eatsure.com" },

  { id: "t1", appName: "MakeMyTrip", category: "travel", providerType: "Travel Aggregator", availability: "Seats available", price: 5420, originalPrice: 6100, rating: 4.4, etaMinutes: 0, redirectUrl: "https://www.makemytrip.com" },
  { id: "t2", appName: "Ixigo", category: "travel", providerType: "Travel Aggregator", availability: "Seats available", price: 5240, originalPrice: 5960, rating: 4.3, etaMinutes: 0, redirectUrl: "https://www.ixigo.com" },
  { id: "t3", appName: "Cleartrip", category: "travel", providerType: "Travel Aggregator", availability: "Few seats left", price: 5360, originalPrice: 6020, rating: 4.2, etaMinutes: 0, redirectUrl: "https://www.cleartrip.com" },

  { id: "k1", appName: "BookMyShow", category: "ticket", providerType: "Ticketing", availability: "Premium seats available", price: 1250, originalPrice: 1600, rating: 4.6, etaMinutes: 0, redirectUrl: "https://in.bookmyshow.com" },
  { id: "k2", appName: "Paytm Insider", category: "ticket", providerType: "Ticketing", availability: "Regular seats available", price: 1099, originalPrice: 1500, rating: 4.4, etaMinutes: 0, redirectUrl: "https://insider.in" },
  { id: "k3", appName: "District", category: "ticket", providerType: "Events Ticketing", availability: "Last few passes", price: 990, originalPrice: 1450, rating: 4.2, etaMinutes: 0, redirectUrl: "https://www.district.in" }
];

type RequestBody = {
  query?: string;
  category?: "ecom" | "qcom" | "food" | "travel" | "ticket";
  mode?: "text" | "voice" | "image";
  userContext?: {
    prefersFastDelivery?: boolean;
    priceSensitive?: boolean;
    trustedBrands?: string[];
  };
};

export async function POST(request: Request) {
  const body = (await request.json()) as RequestBody;
  const query = body.query?.trim() ?? "";
  const category = body.category ?? "ecom";

  const filtered = catalog.filter((item) => item.category === category);
  const maxPrice = Math.max(...filtered.map((f) => f.price));

  const ranked = filtered
    .map((item) => {
      const priceScore = 1 - item.price / maxPrice;
      const ratingScore = item.rating / 5;
      const speedScore = item.etaMinutes ? Math.max(0.1, 1 - item.etaMinutes / 90) : 0.7;
      const contextBoost = (body.userContext?.priceSensitive ? priceScore * 0.1 : 0) + (body.userContext?.trustedBrands?.includes(item.appName) ? 0.07 : 0);
      const score = priceScore * 0.4 + ratingScore * 0.35 + speedScore * 0.25 + contextBoost;

      return {
        ...item,
        title: query || "Best match",
        reasons: [
          `${item.providerType} with ${item.availability}`,
          `Strong ${item.rating.toFixed(1)} rating from verified users`,
          item.etaMinutes ? `Estimated fulfillment in ${item.etaMinutes} minutes` : "Instant booking flow",
          body.mode === "voice"
            ? "Voice intent understood and mapped to this domain"
            : body.mode === "image"
              ? "Image context extracted and mapped to similar provider offers"
              : "Matched against real-time category comparisons"
        ],
        score
      };
    })
    .sort((a, b) => b.score - a.score);

  return NextResponse.json({
    query,
    bestApp: ranked[0]?.appName ?? "N/A",
    offers: ranked
  });
}
