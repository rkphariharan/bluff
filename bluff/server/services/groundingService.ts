import { ThinkingLevel } from '@google/genai';
import { runWithGeminiClient } from '../lib/geminiClient.ts';
import type { ComparisonResponse, GroundedSourceLink, PlatformOffer } from '../../src/types/bluff.ts';

export interface ComparePricesInput {
  query: string;
  vertical: 'ecom' | 'qcom';
  category?: string;
  brand?: string;
  attributes?: Record<string, string>;
  pincode?: string;
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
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

  const prompt = `Search public Indian product listings for:
Product query: "${input.query}"
Vertical: ${input.vertical === 'qcom' ? 'Quick Commerce (India)' : 'E-commerce (India)'}
${input.pincode ? `Target delivery pincode: ${input.pincode}` : ''}
${input.category ? `Category: ${input.category}` : ''}
${input.brand ? `Brand: ${input.brand}` : ''}
${attributeSummary}

Find current publicly listed INR prices, ratings, typical delivery ETAs, offers, and product URLs across relevant Indian platforms among: ${targetPlatforms}.
Only report platforms and prices found in public search results. If an exact variant price is unavailable for a platform, omit it or mark priceInr as null and state "Check live on platform".

Return ONLY valid JSON inside a \`\`\`json code block with this shape:
{
  "summary": "Short 1-2 sentence summary of the best public deal found",
  "offers": [
    {
      "platform": "Flipkart",
      "productTitle": "Exact matched product title",
      "priceInr": 79999,
      "priceDisplay": "₹79,999",
      "rating": "4.6",
      "eta": "1-2 days",
      "offerNote": "Bank / card offer if publicly listed, else —",
      "url": "https://...",
      "availabilityNote": "Public listing / Verify pin-code stock",
      "isBestDeal": true
    }
  ]
}`;

  const response = await runWithGeminiClient((ai) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: GroundedSourceLink[] = [];
  const seenUris = new Set<string>();

  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title || uri;
    if (uri && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({ title: title ?? uri, uri });
    }
  }

  const parsed = extractJsonObject(response.text ?? '');
  const rawOffers = Array.isArray(parsed?.offers) ? parsed.offers : [];

  const offers: PlatformOffer[] = rawOffers.map((item) => {
    const row = item as Record<string, unknown>;
    const numericPrice = typeof row.priceInr === 'number' ? row.priceInr : null;
    return {
      platform: String(row.platform ?? 'Platform'),
      productTitle: String(row.productTitle ?? input.query),
      priceInr: numericPrice,
      priceDisplay: String(
        row.priceDisplay ?? (numericPrice !== null ? `₹${numericPrice.toLocaleString('en-IN')}` : 'Check live')
      ),
      rating: row.rating ? String(row.rating) : null,
      eta: String(row.eta ?? (input.vertical === 'qcom' ? '10–25 mins (pin-dependent)' : '2–4 days')),
      offerNote: String(row.offerNote ?? '—'),
      url: String(
        row.url ??
          sources[0]?.uri ??
          `https://www.google.com/search?q=${encodeURIComponent(input.query + ' ' + String(row.platform ?? ''))}`
      ),
      availabilityNote: String(
        row.availabilityNote ??
          (input.vertical === 'qcom' ? 'Public listed price · Verify pin code' : 'Public listing')
      ),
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

  return {
    query: input.query,
    vertical: input.vertical,
    pincode: input.pincode,
    provider: 'gemini_grounding',
    summary:
      typeof parsed?.summary === 'string' && parsed.summary.trim()
        ? parsed.summary
        : 'Publicly indexed listings gathered via Google Search Grounding.',
    offers,
    sources,
    disclaimer:
      input.vertical === 'qcom'
        ? 'Quick-commerce prices reflect publicly indexed city listings; final stock & instant fees depend on your delivery pin code.'
        : 'Prices reflect publicly indexed merchant pages; confirm bank discounts and stock on checkout.',
  };
}
