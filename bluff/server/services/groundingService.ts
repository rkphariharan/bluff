import { generateStructuredJson } from '../lib/llmClient.ts';
import type { ComparisonResponse, GroundedSourceLink, PlatformOffer } from '../../src/types/bluff.ts';

export interface ComparePricesInput {
  query: string;
  vertical: 'ecom' | 'qcom';
  category?: string;
  brand?: string;
  attributes?: Record<string, string>;
  pincode?: string;
}

export async function comparePlatformPrices(
  input: ComparePricesInput
): Promise<ComparisonResponse> {
  const targetPlatforms =
    input.vertical === 'qcom'
      ? 'Blinkit, Zepto, BigBasket, JioMart, Swiggy Instamart'
      : 'Amazon India, Flipkart, Croma, Reliance Digital, Myntra, Meesho';

  const attributeSummary =
    input.attributes && Object.keys(input.attributes).length > 0
      ? `Selected specifications: ${Object.entries(input.attributes)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')}`
      : '';

  const parsed = await generateStructuredJson<{
    summary?: string;
    offers?: Array<{
      platform: string;
      productTitle: string;
      priceInr: number | null;
      priceDisplay: string;
      rating: string | null;
      eta: string;
      offerNote: string;
      url: string;
      availabilityNote: string;
      isBestDeal: boolean;
    }>;
  }>({
    systemInstruction: `You are a knowledgeable Indian e-commerce price comparison assistant.
Based on your training knowledge of Indian platform pricing, provide realistic estimated prices for the product across the relevant platforms.
Be honest — if you are not confident about a price, set priceInr to null and priceDisplay to "Check live".
Return ONLY valid JSON with keys: summary (string), offers (array).`,
    userContent: `Product: "${input.query}"
Vertical: ${input.vertical === 'qcom' ? 'Quick Commerce' : 'E-commerce'} (India)
${input.pincode ? `Pincode: ${input.pincode}` : ''}
${input.category ? `Category: ${input.category}` : ''}
${input.brand ? `Brand: ${input.brand}` : ''}
${attributeSummary}
Platforms to check: ${targetPlatforms}

Return JSON:
{
  "summary": "1-2 sentence best deal summary",
  "offers": [
    {
      "platform": "Flipkart",
      "productTitle": "exact product title",
      "priceInr": 79999,
      "priceDisplay": "₹79,999",
      "rating": "4.6",
      "eta": "1-2 days",
      "offerNote": "bank offer or —",
      "url": "https://www.flipkart.com/search?q=${encodeURIComponent(input.query)}",
      "availabilityNote": "Estimated · Verify on platform",
      "isBestDeal": true
    }
  ]
}`,
    maxTokens: 1400,
  });

  const rawOffers = Array.isArray(parsed?.offers) ? parsed.offers : [];

  const offers: PlatformOffer[] = rawOffers.map((row) => {
    const numericPrice = typeof row.priceInr === 'number' ? row.priceInr : null;
    return {
      platform: String(row.platform ?? 'Platform'),
      productTitle: String(row.productTitle ?? input.query),
      priceInr: numericPrice,
      priceDisplay: String(
        row.priceDisplay ?? (numericPrice !== null ? `₹${numericPrice.toLocaleString('en-IN')}` : 'Check live')
      ),
      rating: row.rating ? String(row.rating) : null,
      eta: String(row.eta ?? (input.vertical === 'qcom' ? '10–25 mins' : '2–4 days')),
      offerNote: String(row.offerNote ?? '—'),
      url: String(row.url ?? `https://www.google.com/search?q=${encodeURIComponent(input.query + ' ' + String(row.platform ?? ''))}`),
      availabilityNote: String(row.availabilityNote ?? 'Estimated · Verify on platform'),
      isBestDeal: Boolean(row.isBestDeal),
    };
  });

  offers.sort((a, b) => {
    if (a.priceInr === null && b.priceInr === null) return 0;
    if (a.priceInr === null) return 1;
    if (b.priceInr === null) return -1;
    return a.priceInr - b.priceInr;
  });

  if (offers.length > 0 && !offers.some((o) => o.isBestDeal) && offers[0].priceInr !== null) {
    offers[0].isBestDeal = true;
  }

  const sources: GroundedSourceLink[] = offers
    .filter((o) => o.url)
    .map((o) => ({ title: `${o.platform} — ${o.productTitle}`, uri: o.url }));

  return {
    query: input.query,
    vertical: input.vertical,
    pincode: input.pincode,
    provider: 'azure_openai',
    summary:
      typeof parsed?.summary === 'string' && parsed.summary.trim()
        ? parsed.summary
        : 'Price estimates based on AI knowledge. Verify live on each platform.',
    offers,
    sources,
    disclaimer:
      input.vertical === 'qcom'
        ? 'Prices are AI estimates based on training data. Verify live stock and instant delivery fees on each platform.'
        : 'Prices are AI estimates based on training data. Confirm current pricing and bank discounts on checkout.',
  };
}
