import { NextResponse } from "next/server";

const catalog = [
  // ECOM
  { id: "e1", appName: "Amazon", category: "ecom", providerType: "E-commerce Marketplace", availability: "In stock", price: 68999, originalPrice: 72999, rating: 4.6, etaMinutes: 1440, redirectUrl: "https://www.amazon.in", tags: ["iphone", "samsung", "laptop", "phone", "mobile", "electronics", "headphones", "tv", "camera"] },
  { id: "e2", appName: "Flipkart", category: "ecom", providerType: "E-commerce Marketplace", availability: "In stock", price: 67990, originalPrice: 71999, rating: 4.5, etaMinutes: 1440, redirectUrl: "https://www.flipkart.com", tags: ["iphone", "samsung", "laptop", "phone", "mobile", "electronics", "headphones", "tv"] },
  { id: "e3", appName: "Croma", category: "ecom", providerType: "Electronics Retail", availability: "Limited stock", price: 69499, originalPrice: 73999, rating: 4.4, etaMinutes: 1800, redirectUrl: "https://www.croma.com", tags: ["electronics", "laptop", "tv", "camera", "phone"] },
  { id: "e4", appName: "Meesho", category: "ecom", providerType: "Social Commerce", availability: "In stock", price: 65999, originalPrice: 71000, rating: 4.2, etaMinutes: 2880, redirectUrl: "https://www.meesho.com", tags: ["fashion", "clothes", "saree", "kurta", "accessories", "home"] },
  { id: "e5", appName: "Myntra", category: "ecom", providerType: "Fashion Marketplace", availability: "In stock", price: 2499, originalPrice: 3999, rating: 4.5, etaMinutes: 1440, redirectUrl: "https://www.myntra.com", tags: ["fashion", "clothes", "shoes", "dress", "shirt", "jeans", "kurta"] },
  { id: "e6", appName: "Nykaa", category: "ecom", providerType: "Beauty Marketplace", availability: "In stock", price: 899, originalPrice: 1200, rating: 4.4, etaMinutes: 1440, redirectUrl: "https://www.nykaa.com", tags: ["beauty", "skincare", "makeup", "lipstick", "perfume", "grooming"] },
  // QCOM
  { id: "q1", appName: "Blinkit", category: "qcom", providerType: "Quick Commerce", availability: "10-min delivery zone", price: 412, originalPrice: 465, rating: 4.5, etaMinutes: 12, redirectUrl: "https://blinkit.com", tags: ["milk", "bread", "eggs", "grocery", "vegetables", "fruits", "snacks", "water", "juice"] },
  { id: "q2", appName: "Zepto", category: "qcom", providerType: "Quick Commerce", availability: "Fast lane available", price: 398, originalPrice: 450, rating: 4.2, etaMinutes: 10, redirectUrl: "https://www.zeptonow.com", tags: ["milk", "bread", "eggs", "grocery", "vegetables", "fruits", "snacks"] },
  { id: "q3", appName: "Instamart", category: "qcom", providerType: "Quick Commerce", availability: "Express slots open", price: 425, originalPrice: 470, rating: 4.4, etaMinutes: 14, redirectUrl: "https://www.swiggy.com/instamart", tags: ["milk", "bread", "eggs", "grocery", "vegetables", "snacks", "ice cream"] },
  { id: "q4", appName: "BigBasket Now", category: "qcom", providerType: "Quick Commerce", availability: "In stock", price: 430, originalPrice: 480, rating: 4.3, etaMinutes: 20, redirectUrl: "https://www.bigbasket.com", tags: ["grocery", "vegetables", "fruits", "dairy", "milk", "organic"] },
  // FOOD
  { id: "f1", appName: "Swiggy", category: "food", providerType: "Food Delivery", availability: "45 restaurants open", price: 279, originalPrice: 340, rating: 4.5, etaMinutes: 28, redirectUrl: "https://www.swiggy.com", tags: ["pizza", "biryani", "burger", "chinese", "north indian", "south indian", "pasta", "sushi"] },
  { id: "f2", appName: "Zomato", category: "food", providerType: "Food Delivery", availability: "39 restaurants open", price: 265, originalPrice: 330, rating: 4.4, etaMinutes: 32, redirectUrl: "https://www.zomato.com", tags: ["pizza", "biryani", "burger", "chinese", "north indian", "south indian", "pasta", "dessert"] },
  { id: "f3", appName: "EatSure", category: "food", providerType: "Cloud Kitchen Network", availability: "12 kitchens serving", price: 249, originalPrice: 320, rating: 4.3, etaMinutes: 30, redirectUrl: "https://www.eatsure.com", tags: ["biryani", "north indian", "chinese", "meals", "thali"] },
  { id: "f4", appName: "Dunzo", category: "food", providerType: "Hyperlocal Delivery", availability: "Local restaurants open", price: 235, originalPrice: 300, rating: 4.1, etaMinutes: 35, redirectUrl: "https://www.dunzo.com", tags: ["local", "street food", "south indian", "dosa", "idli"] },
  // TRAVEL
  { id: "t1", appName: "MakeMyTrip", category: "travel", providerType: "Travel Aggregator", availability: "Seats available", price: 5420, originalPrice: 6100, rating: 4.4, etaMinutes: 0, redirectUrl: "https://www.makemytrip.com", tags: ["flight", "hotel", "bus", "train", "cab", "holiday", "airport"] },
  { id: "t2", appName: "Ixigo", category: "travel", providerType: "Travel Aggregator", availability: "Seats available", price: 5240, originalPrice: 5960, rating: 4.3, etaMinutes: 0, redirectUrl: "https://www.ixigo.com", tags: ["train", "flight", "bus", "irctc", "pnr", "cab"] },
  { id: "t3", appName: "Cleartrip", category: "travel", providerType: "Travel Aggregator", availability: "Few seats left", price: 5360, originalPrice: 6020, rating: 4.2, etaMinutes: 0, redirectUrl: "https://www.cleartrip.com", tags: ["flight", "hotel", "activities", "cab"] },
  { id: "t4", appName: "Rapido", category: "travel", providerType: "Ride Hailing", availability: "Bikes & autos available", price: 89, originalPrice: 120, rating: 4.3, etaMinutes: 5, redirectUrl: "https://www.rapido.bike", tags: ["bike", "auto", "cab", "local", "airport", "commute"] },
  { id: "t5", appName: "Ola", category: "travel", providerType: "Ride Hailing", availability: "Cabs nearby", price: 220, originalPrice: 280, rating: 4.2, etaMinutes: 7, redirectUrl: "https://www.olacabs.com", tags: ["cab", "auto", "bike", "local", "airport", "commute"] },
  { id: "t6", appName: "Uber", category: "travel", providerType: "Ride Hailing", availability: "Cabs available", price: 240, originalPrice: 290, rating: 4.4, etaMinutes: 6, redirectUrl: "https://www.uber.com/in", tags: ["cab", "auto", "local", "airport", "commute", "premium"] },
  // TICKET
  { id: "k1", appName: "BookMyShow", category: "ticket", providerType: "Ticketing", availability: "Premium seats available", price: 1250, originalPrice: 1600, rating: 4.6, etaMinutes: 0, redirectUrl: "https://in.bookmyshow.com", tags: ["movie", "concert", "ipl", "sports", "event", "comedy", "theatre", "cricket"] },
  { id: "k2", appName: "Paytm Insider", category: "ticket", providerType: "Ticketing", availability: "Regular seats available", price: 1099, originalPrice: 1500, rating: 4.4, etaMinutes: 0, redirectUrl: "https://insider.in", tags: ["concert", "event", "comedy", "music", "festival", "workshop"] },
  { id: "k3", appName: "District", category: "ticket", providerType: "Events Ticketing", availability: "Last few passes", price: 990, originalPrice: 1450, rating: 4.2, etaMinutes: 0, redirectUrl: "https://www.district.in", tags: ["event", "nightlife", "comedy", "music", "festival"] },
  { id: "k4", appName: "Kyazoonga", category: "ticket", providerType: "Sports Ticketing", availability: "Available", price: 850, originalPrice: 1200, rating: 4.1, etaMinutes: 0, redirectUrl: "https://www.kyazoonga.com", tags: ["cricket", "ipl", "sports", "football", "kabaddi", "match"] },
];

type CatalogItem = typeof catalog[0];

function keywordBoost(query: string, item: CatalogItem): number {
  if (!query) return 0;
  const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const tags = item.tags || [];
  const matches = words.filter(word => tags.some(tag => tag.includes(word) || word.includes(tag))).length;
  return Math.min(matches * 0.12, 0.36);
}

function priceWithJitter(basePrice: number, seed: number): number {
  // Deterministic jitter based on seed — consistent per query
  const pseudo = Math.abs(Math.sin(seed) * 10000) % 1;
  const range = basePrice * 0.04;
  const delta = Math.round((pseudo - 0.5) * 2 * range);
  return Math.max(basePrice + delta, Math.round(basePrice * 0.85));
}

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
  const querySeed = query.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);

  const filtered = catalog.filter((item) => item.category === category);
  const prices = filtered.map((item, i) => priceWithJitter(item.price, querySeed + i));
  const maxPrice = Math.max(...prices);

  const ranked = filtered
    .map((item, index) => {
      const livePrice = prices[index];
      const priceScore = 1 - livePrice / maxPrice;
      const ratingScore = item.rating / 5;
      const speedScore = item.etaMinutes ? Math.max(0.1, 1 - item.etaMinutes / 90) : 0.7;
      const boost = keywordBoost(query, item);
      const contextBoost =
        (body.userContext?.priceSensitive ? priceScore * 0.1 : 0) +
        (body.userContext?.trustedBrands?.includes(item.appName) ? 0.08 : 0);
      const score = priceScore * 0.30 + ratingScore * 0.30 + speedScore * 0.25 + boost + contextBoost;

      const reasons: string[] = [];
      if (boost > 0) reasons.push(`Strong match for '${query}'`);
      reasons.push(`${item.providerType} · ${item.availability}`);
      reasons.push(`★ ${item.rating.toFixed(1)} from verified users`);
      if (item.etaMinutes) reasons.push(`Delivered in ~${item.etaMinutes} mins`);
      else reasons.push("Instant booking");
      if (body.userContext?.priceSensitive && priceScore > 0.5) reasons.push("Best value for money");
      if (body.userContext?.trustedBrands?.includes(item.appName)) reasons.push("Your preferred platform");

      return {
        ...item,
        price: livePrice,
        title: query || "Best match",
        reasons,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);

  return NextResponse.json({
    query,
    bestApp: ranked[0]?.appName ?? "N/A",
    offers: ranked,
  });
}
