import { comparePlatformPrices } from '../../bluff/server/services/groundingService.ts';
import {
  compareViaQuickCommerceApi,
  compareMultipleViaQuickCommerceApi,
  isQuickCommerceApiConfigured,
} from '../../bluff/server/services/quickCommerceService.ts';

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Failed to fetch live platform prices.';
  const lower = raw.toLowerCase();
  if (lower.includes('quickcommerce_api_key')) return { status: 400, message: 'QUICKCOMMERCE_API_KEY is not set.' };
  if (lower.includes('rate limit') || lower.includes('429')) return { status: 422, message: 'AI rate limit reached. Please wait a moment and try again.' };
  if (lower.includes('503') || lower.includes('unavailable')) return { status: 422, message: 'AI provider is briefly busy. Please try again.' };
  return { status: 422, message: raw };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { query, queries, vertical, category, brand, attributes, lat, lon, pincode } = req.body ?? {};
    const cleanQueries = Array.isArray(queries)
      ? queries.map((q: unknown) => (typeof q === 'string' ? q.trim() : '')).filter(Boolean).slice(0, 3)
      : [];

    if ((typeof query !== 'string' || !query.trim()) && cleanQueries.length === 0) {
      return res.status(400).json({ error: 'Search query is required for price comparison.' });
    }

    const resolvedVertical: 'ecom' | 'qcom' = vertical === 'qcom' ? 'qcom' : 'ecom';
    const cleanPincode = typeof pincode === 'string' && /^\d{6}$/.test(pincode.trim()) ? pincode.trim() : '560001';
    const resolvedLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 12.9716;
    const resolvedLon = typeof lon === 'number' && Number.isFinite(lon) ? lon : 77.5946;

    if (isQuickCommerceApiConfigured()) {
      const comparison = cleanQueries.length > 1
        ? await compareMultipleViaQuickCommerceApi(cleanQueries, { vertical: resolvedVertical, lat: resolvedLat, lon: resolvedLon, pincode: cleanPincode })
        : await compareViaQuickCommerceApi({ query: (cleanQueries[0] ?? String(query)).trim(), vertical: resolvedVertical, lat: resolvedLat, lon: resolvedLon, pincode: cleanPincode });
      return res.json(comparison);
    }

    const comparison = await comparePlatformPrices({ query: (cleanQueries[0] ?? String(query)).trim(), vertical: resolvedVertical, category, brand, attributes, pincode: cleanPincode });
    res.json(comparison);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
}
