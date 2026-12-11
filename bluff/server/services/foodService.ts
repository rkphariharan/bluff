import { generateStructuredJson } from '../lib/llmClient.ts';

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
  provider: 'swiggy' | 'zomato';
  isOpen: boolean;
  discount?: string;
  vegOnly?: boolean;
}

export interface FoodSearchResult {
  provider: 'swiggy' | 'zomato';
  restaurants: FoodRestaurant[];
  error?: string;
}

// ── Swiggy public web API ─────────────────────────────────────────────────────

async function searchSwiggy(query: string, lat: number, lon: number): Promise<FoodRestaurant[]> {
  const url = `https://www.swiggy.com/dapi/restaurants/search/v3?lat=${lat}&lng=${lon}&str=${encodeURIComponent(query)}&trackingId=undefined&submitAction=ENTER`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-IN,en;q=0.9',
      'Referer': 'https://www.swiggy.com/',
      'Origin': 'https://www.swiggy.com',
    },
  });

  if (!res.ok) throw new Error(`Swiggy API error: ${res.status}`);
  const data = await res.json() as Record<string, unknown>;

  const cards = (data?.data as Record<string, unknown>)?.cards as Array<Record<string, unknown>> ?? [];
  const restaurants: FoodRestaurant[] = [];

  for (const card of cards) {
    const cardData = (card?.card as Record<string, unknown>)?.card as Record<string, unknown>;
    const r = (cardData?.data as Record<string, unknown>)?.data as Record<string, unknown>;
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

// ── Zomato public web API ─────────────────────────────────────────────────────

async function searchZomato(query: string, lat: number, lon: number): Promise<FoodRestaurant[]> {
  const url = `https://www.zomato.com/webroutes/search/home?q=${encodeURIComponent(query)}&lat=${lat}&lon=${lon}&delivery=1`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'en-IN,en;q=0.9',
      'Referer': 'https://www.zomato.com/',
      'x-zomato-csrft': '1',
    },
  });

  if (!res.ok) throw new Error(`Zomato API error: ${res.status}`);
  const data = await res.json() as Record<string, unknown>;

  const sections = (data?.sections as Array<Record<string, unknown>>) ?? [];
  const restaurants: FoodRestaurant[] = [];

  for (const section of sections) {
    const items = (section?.restaurants as Array<Record<string, unknown>>) ?? [];
    for (const item of items) {
      const r = (item?.restaurant as Record<string, unknown>) ?? item;
      if (!r?.name) continue;
      const userRating = r.user_rating as Record<string, unknown> | undefined;
      restaurants.push({
        id: String(r.id ?? ''),
        name: String(r.name),
        cuisine: String(r.cuisines ?? ''),
        rating: userRating?.aggregate_rating ? String(userRating.aggregate_rating) : null,
        deliveryTime: r.order_delivery_time ? `${r.order_delivery_time} mins` : '30-40 mins',
        deliveryFee: r.delivery_fee ? `₹${r.delivery_fee}` : '₹0',
        minOrder: r.minimum_order ? `₹${r.minimum_order}` : '',
        imageUrl: r.featured_image as string | undefined,
        url: r.url as string || `https://www.zomato.com/`,
        provider: 'zomato',
        isOpen: (r.is_delivering_now as number) === 1,
        discount: undefined,
      });
    }
  }
  return restaurants.slice(0, 15);
}

// ── LLM cross-match ───────────────────────────────────────────────────────────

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
      relevantSwiggy: string[];
      relevantZomato: string[];
    }>({
      systemInstruction: `You are a food delivery data analyst. Given a search query and restaurant lists from Swiggy and Zomato, filter out restaurants NOT relevant to the search query. Return only the names of relevant restaurants from each platform. Return ONLY valid JSON: {"relevantSwiggy": ["name1"], "relevantZomato": ["name1"]}`,
      userContent: `Query: "${query}"\nSwiggy: ${swiggyList.map((r) => r.name).join(', ')}\nZomato: ${zomatoList.map((r) => r.name).join(', ')}`,
      maxTokens: 600,
      temperature: 0.1,
    });
    const rs = new Set(parsed.relevantSwiggy ?? swiggyList.map((r) => r.name));
    const rz = new Set(parsed.relevantZomato ?? zomatoList.map((r) => r.name));
    return {
      swiggy: swiggyList.filter((r) => rs.has(r.name)),
      zomato: zomatoList.filter((r) => rz.has(r.name)),
    };
  } catch {
    return { swiggy: swiggyList, zomato: zomatoList };
  }
}

// ── Main compare ──────────────────────────────────────────────────────────────

export async function compareFoodPrices(
  _userId: string,
  query: string,
  lat: number,
  lon: number
): Promise<{ swiggy: FoodSearchResult; zomato: FoodSearchResult }> {
  const [swiggyRaw, zomatoRaw] = await Promise.allSettled([
    searchSwiggy(query, lat, lon),
    searchZomato(query, lat, lon),
  ]);

  const swiggyList = swiggyRaw.status === 'fulfilled' ? swiggyRaw.value : [];
  const zomatoList = zomatoRaw.status === 'fulfilled' ? zomatoRaw.value : [];
  const swiggyError = swiggyRaw.status === 'rejected' ? String(swiggyRaw.reason) : undefined;
  const zomatoError = zomatoRaw.status === 'rejected' ? String(zomatoRaw.reason) : undefined;

  const matched = await crossMatchRestaurants(query, swiggyList, zomatoList);

  return {
    swiggy: { provider: 'swiggy', restaurants: matched.swiggy, error: swiggyError },
    zomato: { provider: 'zomato', restaurants: matched.zomato, error: zomatoError },
  };
}
