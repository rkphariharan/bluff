import { generateStructuredJson } from '../lib/llmClient.ts';
import { getProviderToken, deleteProviderToken, type FoodProvider } from './providerAuthService.ts';

export interface FoodRestaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: string | null;
  deliveryTime: string;
  deliveryFee: string;
  minOrder: string;
  imageUrl?: string;
  url: string;
  provider: FoodProvider;
  isOpen: boolean;
  discount?: string;
  distance?: string;
  vegOnly?: boolean;
}

export interface FoodSearchResult {
  provider: FoodProvider;
  restaurants: FoodRestaurant[];
  requiresAuth: boolean;
}

// ── Swiggy search ─────────────────────────────────────────────────────────────

async function searchSwiggy(query: string, lat: number, lon: number, token: string): Promise<FoodRestaurant[]> {
  const res = await fetch(
    `https://prod-api.swiggy.com/api/restaurants/search/v3?lat=${lat}&lng=${lon}&str=${encodeURIComponent(query)}&trackingId=undefined&submitAction=ENTER`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'User-Agent': 'Swiggy/4.0 (Android)',
        'Content-Type': 'application/json',
      },
    }
  );

  if (res.status === 401 || res.status === 403) throw new Error('TOKEN_EXPIRED');

  const data = await res.json() as Record<string, unknown>;
  const cards = (data?.data as Record<string, unknown>)?.cards as Array<Record<string, unknown>> ?? [];

  const restaurants: FoodRestaurant[] = [];
  for (const card of cards) {
    const info = (card?.card as Record<string, unknown>)?.card as Record<string, unknown>;
    const r = (info?.data as Record<string, unknown>)?.data as Record<string, unknown>;
    if (!r?.name) continue;
    const sla = r.sla as Record<string, unknown> | undefined;
    const feeDetails = r.feeDetails as Record<string, unknown> | undefined;
    const discountInfo = r.aggregatedDiscountInfoV3 as Record<string, unknown> | undefined;
    restaurants.push({
      id: String(r.id ?? ''),
      name: String(r.name),
      cuisine: Array.isArray(r.cuisines) ? (r.cuisines as string[]).slice(0, 3).join(', ') : '',
      rating: r.avgRating ? String(r.avgRating) : null,
      deliveryTime: sla?.deliveryTime ? `${sla.deliveryTime} mins` : '30-40 mins',
      deliveryFee: feeDetails?.totalFee !== undefined ? `₹${feeDetails.totalFee}` : '₹0',
      minOrder: r.costForTwo ? `₹${Math.round(Number(r.costForTwo) / 2)}` : '',
      imageUrl: r.cloudinaryImageId
        ? `https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_660/${r.cloudinaryImageId}`
        : undefined,
      url: `https://www.swiggy.com/restaurants/${String(r.name).toLowerCase().replace(/\s+/g, '-')}-${r.id}`,
      provider: 'swiggy',
      isOpen: r.isOpen !== false,
      discount: discountInfo?.header ? String(discountInfo.header) : undefined,
      vegOnly: r.veg === 1,
    });
  }
  return restaurants.slice(0, 15);
}

// ── Zomato search ─────────────────────────────────────────────────────────────

async function searchZomato(query: string, lat: number, lon: number, token: string): Promise<FoodRestaurant[]> {
  const res = await fetch(
    `https://api.zomato.com/api/v2/search?q=${encodeURIComponent(query)}&lat=${lat}&lon=${lon}&count=15`,
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'User-Agent': 'Zomato/17.0 (Android)',
      },
    }
  );

  if (res.status === 401 || res.status === 403) throw new Error('TOKEN_EXPIRED');

  const data = await res.json() as Record<string, unknown>;
  const results = (data?.restaurants as Array<Record<string, unknown>>) ?? [];

  return results.slice(0, 15).map((item) => {
    const r = (item.restaurant as Record<string, unknown>) ?? item;
    const userRating = r.user_rating as Record<string, unknown> | undefined;
    return {
      id: String(r.id ?? ''),
      name: String(r.name ?? ''),
      cuisine: String(r.cuisines ?? ''),
      rating: userRating?.aggregate_rating ? String(userRating.aggregate_rating) : null,
      deliveryTime: r.order_delivery_time ? `${r.order_delivery_time} mins` : '30-40 mins',
      deliveryFee: '₹0',
      minOrder: r.minimum_order ? `₹${r.minimum_order}` : '',
      imageUrl: r.featured_image as string | undefined,
      url: r.url as string || 'https://www.zomato.com/',
      provider: 'zomato',
      isOpen: (r.is_delivering_now as number) === 1,
      discount: undefined,
      distance: r.distance_string as string | undefined,
    };
  });
}

// ── LLM cross-match: verify restaurant names match across platforms ────────────

async function crossMatchRestaurants(
  query: string,
  swiggyList: FoodRestaurant[],
  zomatoList: FoodRestaurant[]
): Promise<{ swiggy: FoodRestaurant[]; zomato: FoodRestaurant[] }> {
  if (swiggyList.length === 0 || zomatoList.length === 0) {
    return { swiggy: swiggyList, zomato: zomatoList };
  }

  try {
    const parsed = await generateStructuredJson<{
      matches: Array<{ swiggyName: string; zomatoName: string; isSameRestaurant: boolean }>;
      relevantSwiggy: string[];
      relevantZomato: string[];
    }>({
      systemInstruction: `You are a food delivery data analyst. Given a search query and restaurant lists from Swiggy and Zomato, do two things:
1. Identify which restaurants appear on BOTH platforms (same restaurant, possibly slightly different names).
2. Filter out restaurants that are NOT relevant to the search query.

Return ONLY valid JSON:
{
  "matches": [{"swiggyName": "...", "zomatoName": "...", "isSameRestaurant": true}],
  "relevantSwiggy": ["name1", "name2"],
  "relevantZomato": ["name1", "name2"]
}`,
      userContent: `Search query: "${query}"
Swiggy restaurants: ${swiggyList.map((r) => r.name).join(', ')}
Zomato restaurants: ${zomatoList.map((r) => r.name).join(', ')}`,
      maxTokens: 800,
      temperature: 0.1,
    });

    const relevantSwiggy = new Set(parsed.relevantSwiggy ?? swiggyList.map((r) => r.name));
    const relevantZomato = new Set(parsed.relevantZomato ?? zomatoList.map((r) => r.name));

    return {
      swiggy: swiggyList.filter((r) => relevantSwiggy.has(r.name)),
      zomato: zomatoList.filter((r) => relevantZomato.has(r.name)),
    };
  } catch {
    // LLM failed — return as-is
    return { swiggy: swiggyList, zomato: zomatoList };
  }
}

// ── Main compare function ─────────────────────────────────────────────────────

export async function compareFoodPrices(
  userId: string,
  query: string,
  lat: number,
  lon: number
): Promise<{ swiggy: FoodSearchResult; zomato: FoodSearchResult }> {
  const [swiggyToken, zomatoToken] = await Promise.all([
    getProviderToken(userId, 'swiggy'),
    getProviderToken(userId, 'zomato'),
  ]);

  const [swiggyRaw, zomatoRaw] = await Promise.all([
    (async (): Promise<FoodSearchResult> => {
      if (!swiggyToken) return { provider: 'swiggy', restaurants: [], requiresAuth: true };
      try {
        const restaurants = await searchSwiggy(query, lat, lon, swiggyToken.token);
        return { provider: 'swiggy', restaurants, requiresAuth: false };
      } catch (err) {
        if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
          await deleteProviderToken(userId, 'swiggy');
          return { provider: 'swiggy', restaurants: [], requiresAuth: true };
        }
        return { provider: 'swiggy', restaurants: [], requiresAuth: false };
      }
    })(),
    (async (): Promise<FoodSearchResult> => {
      if (!zomatoToken) return { provider: 'zomato', restaurants: [], requiresAuth: true };
      try {
        const restaurants = await searchZomato(query, lat, lon, zomatoToken.token);
        return { provider: 'zomato', restaurants, requiresAuth: false };
      } catch (err) {
        if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
          await deleteProviderToken(userId, 'zomato');
          return { provider: 'zomato', restaurants: [], requiresAuth: true };
        }
        return { provider: 'zomato', restaurants: [], requiresAuth: false };
      }
    })(),
  ]);

  // LLM cross-match to filter relevant and identify same restaurants
  const matched = await crossMatchRestaurants(query, swiggyRaw.restaurants, zomatoRaw.restaurants);

  return {
    swiggy: { ...swiggyRaw, restaurants: matched.swiggy },
    zomato: { ...zomatoRaw, restaurants: matched.zomato },
  };
}
