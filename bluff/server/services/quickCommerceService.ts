import { generateStructuredJson } from '../lib/llmClient.ts';
import type {
  ComparisonResponse,
  PlatformOffer,
  PlatformVariantOption,
  ProductComparisonGroup,
} from '../../src/types/bluff.ts';

export interface QuickCommerceSearchInput {
  query: string;
  vertical: 'ecom' | 'qcom';
  lat: number;
  lon: number;
  pincode: string;
}

const ACCESSORY_KEYWORDS = [
  'back cover',
  'mobile cover',
  'phone cover',
  'case cover',
  'back case',
  'flip cover',
  'magsafe case',
  'silicone case',
  'bumper case',
  'shockproof bumper',
  'bumper for',
  'luxury kase',
  'kase ',
  ' case ',
  'cover for',
  'compatible with magsafe',
  'camera protection',
  'pc & tpu',
  'tpu ',
  'tempered glass',
  'screen guard',
  'screen protector',
  'camera lens protector',
  'lens guard',
  'lens protector',
  'skin sticker',
  'skin wrap',
  'charging cable',
  'data cable',
  'adapter',
  'power bank',
  'ear tips',
  'watch strap',
  'silicone band',
  'dummy phone',
  'mobile accessories',
  'phone holder',
  'ring stand',
];

const KNOWN_COLOR_REGEX =
  /\b(Deep Blue|Desert Titanium|Natural Titanium|Black Titanium|White Titanium|Cosmic Orange|Ultramarine|Space Black|Space Gray|Space Grey|Jet Black|Rose Gold|Starlight|Midnight|Titanium Gray|Titanium Silver|Titanium Blue|Titanium Black|Icyblue|Mint|Lavender|Graphite|Phantom Black|Obsidian|Porcelain|Hazel|Coral|Silver|Gold|Black|White|Blue|Green|Pink|Purple|Red|Orange|Yellow|Grey|Gray|Bronze|Teal|Beige)\b/i;

export function isQuickCommerceApiConfigured(): boolean {
  const raw = (process.env.QUICKCOMMERCE_API_KEY ?? '').trim().replace(/^['"]|['"]$/g, '');
  return Boolean(raw && raw !== 'MY_QUICKCOMMERCE_API_KEY');
}

function normalizePlatformDisplay(rawPlatform: string): string {
  const map: Record<string, string> = {
    BlinkIt: 'Blinkit',
    blinkit: 'Blinkit',
    Zepto: 'Zepto',
    zepto: 'Zepto',
    Swiggy: 'Swiggy Instamart',
    swiggy: 'Swiggy Instamart',
    BigBasket: 'BigBasket',
    bigbasket: 'BigBasket',
    DMart: 'DMart Ready',
    dmart: 'DMart Ready',
    JioMart: 'JioMart',
    jiomart: 'JioMart',
    Minutes: 'Flipkart Minutes',
    Amazon: 'Amazon',
    amazon: 'Amazon',
    Flipkart: 'Flipkart',
    flipkart: 'Flipkart',
    Myntra: 'Myntra',
    myntra: 'Myntra',
    Meesho: 'Meesho',
    meesho: 'Meesho',
    Croma: 'Croma',
    croma: 'Croma',
    RelianceDigital: 'Reliance Digital',
    reliancedigital: 'Reliance Digital',
    Nykaa: 'Nykaa',
    nykaa: 'Nykaa',
    Ajio: 'AJIO',
    ajio: 'AJIO',
  };
  return map[rawPlatform] ?? rawPlatform;
}

function fallbackPlatformSearchUrl(platform: string, query: string): string {
  const q = encodeURIComponent(query);
  const lower = platform.toLowerCase();
  if (lower.includes('amazon')) return `https://www.amazon.in/s?k=${q}`;
  if (lower.includes('flipkart minutes')) return `https://www.flipkart.com/search?q=${q}`;
  if (lower.includes('flipkart')) return `https://www.flipkart.com/search?q=${q}`;
  if (lower.includes('myntra')) return `https://www.myntra.com/${encodeURIComponent(query.replace(/\s+/g, '-'))}`;
  if (lower.includes('meesho')) return `https://www.meesho.com/search?q=${q}`;
  if (lower.includes('blinkit')) return `https://blinkit.com/s/?q=${q}`;
  if (lower.includes('zepto')) return `https://www.zeptonow.com/search?query=${q}`;
  if (lower.includes('swiggy') || lower.includes('instamart')) return `https://www.swiggy.com/instamart/search?query=${q}`;
  if (lower.includes('bigbasket')) return `https://www.bigbasket.com/ps/?q=${q}`;
  if (lower.includes('jiomart')) return `https://www.jiomart.com/search/${q}`;
  if (lower.includes('dmart')) return `https://www.dmart.in/search?searchTerm=${q}`;
  return `https://www.google.com/search?q=${encodeURIComponent(platform + ' ' + query)}`;
}

function toNumeric(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[₹,\s]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function formatRating(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0 && num <= 5) {
    return num.toFixed(1);
  }
  return String(raw);
}

function extractImageUrl(item: Record<string, unknown>): string | null {
  const candidates: unknown[] = [
    item.image,
    item.image_url,
    item.imageUrl,
    item.img,
    item.thumbnail,
    item.thumbnail_url,
    item.product_image,
    Array.isArray(item.images) ? item.images[0] : null,
    Array.isArray(item.image_urls) ? item.image_urls[0] : null,
    Array.isArray(item.media) ? item.media[0] : null,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().startsWith('http')) {
      return c.trim();
    }
    if (c && typeof c === 'object' && 'url' in c && typeof (c as { url?: unknown }).url === 'string') {
      const u = ((c as { url: string }).url).trim();
      if (u.startsWith('http')) return u;
    }
  }
  return null;
}

function isLikelyAccessoryJunk(title: string, userQuery: string, priceInr?: number | null): boolean {
  const lowerQuery = userQuery.toLowerCase();
  const userWantsAccessory =
    /\b(case|cover|glass|guard|protector|charger|cable|adapter|strap|skin|pouch|stand|holder|bumper)\b/i.test(
      lowerQuery
    );
  if (userWantsAccessory) return false;

  const lowerTitle = ` ${title.toLowerCase()} `;
  if (ACCESSORY_KEYWORDS.some((kw) => lowerTitle.includes(kw))) {
    return true;
  }
  if (/\b(case|cover|bumper|guard|protector|glass|skin|strap|holder|stand|pouch)\b/i.test(title)) {
    return true;
  }
  if (/\bfor\s+(apple\s+)?(iphone|galaxy|pixel|oneplus|macbook|ipad|watch|airpods)\b/i.test(title)) {
    return true;
  }
  const isHighTicketDeviceQuery =
    /\b(iphone|galaxy s|galaxy z|pixel \d|oneplus \d|macbook|ipad|playstation|ps5|thinkpad|xps|pavilion)\b/i.test(
      lowerQuery
    );
  if (isHighTicketDeviceQuery && typeof priceInr === 'number' && priceInr > 0 && priceInr < 5000) {
    return true;
  }
  return false;
}

function extractColorOrVariantLabel(title: string): string | null {
  const parenMatch = title.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const inside = parenMatch[1];
    const colorHit = inside.match(KNOWN_COLOR_REGEX);
    if (colorHit) return colorHit[1].trim();
    const firstPart = inside.split(',')[0]?.trim();
    if (firstPart && firstPart.length <= 28 && !/\d+\s*(gb|tb|ml|g|kg|l)\b/i.test(firstPart)) {
      return firstPart;
    }
  }
  const colorHit = title.match(KNOWN_COLOR_REGEX);
  if (colorHit) return colorHit[1].trim();
  return null;
}

function relevanceScore(itemName: string, query: string): number {
  const lowerName = itemName.toLowerCase();
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  let hits = 0;
  for (const token of tokens) {
    if (lowerName.includes(token)) hits += 1;
  }
  return hits;
}

interface CandidateListing {
  id: string;
  platform: string;
  productTitle: string;
  priceInr: number | null;
  mrpInr: number | null;
  priceDisplay: string;
  rating: string | null;
  eta: string;
  offerNote: string;
  url: string;
  imageUrl: string | null;
  inStock: boolean;
  availabilityNote: string;
  detectedVariant: string | null;
}

function buildCandidate(
  item: Record<string, unknown>,
  platformName: string,
  query: string,
  vertical: 'ecom' | 'qcom',
  pincode: string,
  idx: number
): CandidateListing {
  const platObj =
    item.platform && typeof item.platform === 'object'
      ? (item.platform as Record<string, unknown>)
      : null;
  const plat = normalizePlatformDisplay(String(platObj?.name ?? platformName));
  const price = toNumeric(item.offer_price ?? item.price ?? item.selling_price);
  const mrp = toNumeric(item.mrp);
  const inStock = item.available !== false && item.stock !== false && item.in_stock !== false;
  const eta = String(
    platObj?.sla ??
      item.platform_sla ??
      item.sla ??
      item.eta ??
      (vertical === 'qcom' ? '10–20 mins' : '2–4 days')
  );
  const productTitle = String(item.name ?? item.title ?? query).trim();
  return {
    id: `${plat}-${idx}`,
    platform: plat,
    productTitle,
    priceInr: price,
    mrpInr: mrp,
    priceDisplay: price !== null ? `₹${price.toLocaleString('en-IN')}` : 'Check live',
    rating: formatRating(item.rating),
    eta,
    offerNote: mrp && price && mrp > price ? `Save ₹${(mrp - price).toLocaleString('en-IN')} off MRP` : '—',
    url: String(item.deeplink ?? item.url ?? item.product_url ?? fallbackPlatformSearchUrl(plat, query)),
    imageUrl: extractImageUrl(item),
    inStock,
    availabilityNote: inStock ? `In stock · PIN ${pincode}` : `Out of stock · PIN ${pincode}`,
    detectedVariant: extractColorOrVariantLabel(productTitle),
  };
}

async function curateListingsWithGemini(
  query: string,
  candidates: CandidateListing[]
): Promise<Map<string, { keep: boolean; variantLabel?: string }>> {
  const decisions = new Map<string, { keep: boolean; variantLabel?: string }>();
  if (candidates.length === 0) return decisions;

  const compactList = candidates.map((c) => ({
    id: c.id,
    platform: c.platform,
    title: c.productTitle,
    price: c.priceDisplay,
  }));

  const prompt = `Target product query: "${query}"\nCandidate listings:\n${JSON.stringify(compactList)}`;

  try {
    const parsed = await generateStructuredJson<{
      items?: Array<{ id?: string; keep?: boolean; variantLabel?: string }>;
    }>({
      systemInstruction: `You are BLUFF's strict product listing verifier.
Given the user's target product query and candidate merchant listings, mark keep=true ONLY for genuine listings of the requested product itself.
CRITICAL JUNK FILTERING RULES:
- If the user asked for a phone, laptop, tablet, watch, headphones, TV, appliance, or grocery item, mark keep=false for accessories, back covers, mobile cases, tempered glass, screen protectors, skins, cables, chargers, boxes, or unrelated cheaper products (for example, a ₹70 or ₹459 iPhone case when the user searched for an iPhone).
- Only keep accessories if the user explicitly searched for an accessory.
- For each kept item, extract a short clean color/edition label in variantLabel (e.g. "Deep Blue", "Cosmic Orange", "Silver", "Black Titanium", "1L", "500ml") if visible in the title, else empty string.

Return ONLY valid JSON: { "items": [{ "id": string, "keep": boolean, "variantLabel": string }] }`,
      userContent: prompt,

    });

    for (const row of parsed.items ?? []) {
      if (row.id) {
        decisions.set(row.id, {
          keep: Boolean(row.keep),
          variantLabel: row.variantLabel?.trim() || undefined,
        });
      }
    }
  } catch {
    // Graceful fallback: deterministic accessory filter remains active if LLM is temporarily busy
  }

  return decisions;
}

export async function compareViaQuickCommerceApi(
  input: QuickCommerceSearchInput
): Promise<ComparisonResponse> {
  const apiKey = (process.env.QUICKCOMMERCE_API_KEY ?? '').trim().replace(/^['"]|['"]$/g, '');
  if (!apiKey || apiKey === 'MY_QUICKCOMMERCE_API_KEY') {
    throw new Error('QUICKCOMMERCE_API_KEY is not configured in environment secrets.');
  }

  const platforms =
    input.vertical === 'qcom'
      ? 'BlinkIt,Zepto,Swiggy,BigBasket,JioMart,DMart'
      : 'Amazon,Flipkart,Myntra,Meesho,Nykaa,Ajio';

  // For ecom: clean the query — strip verbose RAM/storage specs that prevent QCAPI from finding the product
  // e.g. "Samsung Galaxy S23+ 8GB RAM + 256GB Storage" -> "Samsung Galaxy S23+"
  const cleanedQuery = input.vertical === 'ecom'
    ? input.query
        .replace(/\b\d+\s*GB\s*(RAM|Storage|ROM|Memory|SSD|HDD)?\b/gi, '')
        .replace(/\b\d+\s*TB\s*(Storage|SSD|HDD)?\b/gi, '')
        .replace(/\+\s*\+/g, '+')
        .replace(/\s{2,}/g, ' ')
        .trim()
    : input.query;

  const params = new URLSearchParams({
    q: cleanedQuery,
    lat: String(input.lat),
    lon: String(input.lon),
    pincode: input.pincode,
    platforms,
  });

  const url = `https://api.quickcommerceapi.com/v1/groupsearch?${params.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-API-Key': apiKey,
      Accept: 'application/json',
    },
  });

  const rawText = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(`QuickCommerceAPI returned unexpected response (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    const errMsg =
      (typeof json.message === 'string' && json.message) ||
      (typeof json.error === 'string' && json.error) ||
      `QuickCommerceAPI error (HTTP ${res.status})`;
    throw new Error(errMsg);
  }

  const rootData =
    json.data && typeof json.data === 'object' && !Array.isArray(json.data)
      ? (json.data as Record<string, unknown>)
      : json;
  const resultsNode = (rootData.results ?? json.results ?? rootData) as unknown;

  const candidatesByPlatform = new Map<string, CandidateListing[]>();

  if (Array.isArray(resultsNode)) {
    resultsNode.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const item = entry as Record<string, unknown>;
      const cand = buildCandidate(item, String(item.platform ?? 'Platform'), input.query, input.vertical, input.pincode, idx);
      if (isLikelyAccessoryJunk(cand.productTitle, input.query, cand.priceInr)) return;
      const bucket = candidatesByPlatform.get(cand.platform) ?? [];
      if (bucket.length < 8) bucket.push(cand);
      candidatesByPlatform.set(cand.platform, bucket);
    });
  } else if (resultsNode && typeof resultsNode === 'object') {
    const metadataKeys = new Set(['query', 'platforms', 'failed_platforms', 'lat', 'lon', 'pincode', 'credit_cost']);
    for (const [rawPlatform, payload] of Object.entries(resultsNode as Record<string, unknown>)) {
      if (metadataKeys.has(rawPlatform) || !payload || typeof payload !== 'object') continue;
      const group = payload as Record<string, unknown>;
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(group.products)
          ? group.products
          : Array.isArray(group.items)
            ? group.items
            : Array.isArray(group.data)
              ? group.data
              : [];
      if (list.length === 0) continue;

      const sortedMatches = [...list]
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .filter((x) => {
          const itemPrice = toNumeric(x.offer_price ?? x.price ?? x.selling_price);
          return !isLikelyAccessoryJunk(String(x.name ?? x.title ?? ''), input.query, itemPrice);
        })
        .sort((a, b) => {
          const aStock = a.available !== false && a.stock !== false && a.in_stock !== false ? 0 : 1;
          const bStock = b.available !== false && b.stock !== false && b.in_stock !== false ? 0 : 1;
          if (aStock !== bStock) return aStock - bStock;
          const aRel = relevanceScore(String(a.name ?? a.title ?? ''), input.query);
          const bRel = relevanceScore(String(b.name ?? b.title ?? ''), input.query);
          if (aRel !== bRel) return bRel - aRel;
          const ap = toNumeric(a.offer_price ?? a.price ?? a.selling_price) ?? Number.MAX_SAFE_INTEGER;
          const bp = toNumeric(b.offer_price ?? b.price ?? b.selling_price) ?? Number.MAX_SAFE_INTEGER;
          return ap - bp;
        });

      const topSlice = sortedMatches.slice(0, 8);
      for (let i = 0; i < topSlice.length; i++) {
        const cand = buildCandidate(topSlice[i], rawPlatform, input.query, input.vertical, input.pincode, i);
        const bucket = candidatesByPlatform.get(cand.platform) ?? [];
        bucket.push(cand);
        candidatesByPlatform.set(cand.platform, bucket);
      }
    }
  }

  const allCandidates = Array.from(candidatesByPlatform.values()).flat();
  // Skip LLM curation for qcom — grocery items have no accessory junk problem
  // For ecom, run curation to filter accessories/unrelated items
  const geminiDecisions = input.vertical === 'ecom'
    ? await curateListingsWithGemini(input.query, allCandidates)
    : new Map<string, { keep: boolean; variantLabel?: string }>();

  const offers: PlatformOffer[] = [];
  for (const [, bucket] of candidatesByPlatform.entries()) {
    const filtered = bucket.filter((cand) => {
      const verdict = geminiDecisions.get(cand.id);
      if (verdict) return verdict.keep;
      return true;
    });

    if (filtered.length === 0) continue;

    // Group deduplicated color/variant options per platform
    const variantMap = new Map<string, PlatformVariantOption>();
    for (const cand of filtered) {
      const geminiLabel = geminiDecisions.get(cand.id)?.variantLabel;
      const label = geminiLabel || cand.detectedVariant || 'Standard';
      const key = label.toLowerCase();
      const existing = variantMap.get(key);
      if (
        !existing ||
        (cand.priceInr !== null && (existing.priceInr === null || cand.priceInr < existing.priceInr))
      ) {
        variantMap.set(key, {
          label,
          priceInr: cand.priceInr,
          mrpInr: cand.mrpInr,
          priceDisplay: cand.priceDisplay,
          productTitle: cand.productTitle,
          url: cand.url,
          imageUrl: cand.imageUrl,
          inStock: cand.inStock,
        });
      }
    }

    const availableVariants = Array.from(variantMap.values());
    const primary = filtered[0];

    offers.push({
      platform: primary.platform,
      productTitle: primary.productTitle,
      priceInr: primary.priceInr,
      mrpInr: primary.mrpInr,
      priceDisplay: primary.priceDisplay,
      rating: primary.rating,
      eta: primary.eta,
      offerNote: primary.offerNote,
      url: primary.url,
      imageUrl: primary.imageUrl ?? availableVariants.find((v) => v.imageUrl)?.imageUrl ?? null,
      availableVariants,
      availabilityNote: primary.availabilityNote,
      inStock: primary.inStock,
    });
  }

  offers.sort((a, b) => {
    if (a.inStock === false && b.inStock !== false) return 1;
    if (a.inStock !== false && b.inStock === false) return -1;
    if (a.priceInr === null && b.priceInr === null) return 0;
    if (a.priceInr === null) return 1;
    if (b.priceInr === null) return -1;
    return a.priceInr - b.priceInr;
  });

  if (offers.length > 0 && offers[0].priceInr !== null && offers[0].inStock !== false) {
    offers[0].isBestDeal = true;
  }

  const best = offers.find((o) => o.isBestDeal);
  return {
    query: input.query,
    vertical: input.vertical,
    pincode: input.pincode,
    provider: 'quickcommerceapi',
    summary: best
      ? `Lowest verified listing for PIN ${input.pincode}: ${best.platform} at ${best.priceDisplay}.`
      : offers.length === 0
        ? `No verified non-accessory listings matched "${input.query}" for PIN ${input.pincode}.`
        : `Live comparison across platforms for PIN ${input.pincode}.`,
    offers,
    sources: [],
    disclaimer: `Live prices, photos & available colors fetched for pincode ${input.pincode} via QuickCommerceAPI.`,
  };
}

export async function compareMultipleViaQuickCommerceApi(
  queries: string[],
  baseInput: Omit<QuickCommerceSearchInput, 'query'>
): Promise<ComparisonResponse> {
  const cleanQueries = queries.map((q) => q.trim()).filter(Boolean).slice(0, 3);
  const results = await Promise.all(
    cleanQueries.map((q) => compareViaQuickCommerceApi({ ...baseInput, query: q }))
  );

  const productGroups: ProductComparisonGroup[] = results.map((res) => ({
    productName: res.query,
    summary: res.summary,
    offers: res.offers,
  }));

  const combinedOffers = results.flatMap((r) => r.offers);
  return {
    query: cleanQueries.join(' vs '),
    vertical: baseInput.vertical,
    pincode: baseInput.pincode,
    provider: 'quickcommerceapi',
    summary: `Side-by-side platform comparison for ${cleanQueries.join(' vs ')} (PIN ${baseInput.pincode}).`,
    offers: combinedOffers,
    productGroups,
    sources: [],
    disclaimer: `Live multi-product prices & available variants fetched for pincode ${baseInput.pincode} via QuickCommerceAPI.`,
  };
}
