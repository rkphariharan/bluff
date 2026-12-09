import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  compareMultipleViaQuickCommerceApi,
  compareViaQuickCommerceApi,
  isQuickCommerceApiConfigured,
} from '../../bluff/server/services/quickCommerceService.js';
import { comparePlatformPrices } from '../../bluff/server/services/groundingService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { query, queries, vertical, category, brand, attributes, lat, lon, pincode } = req.body ?? {};
    const cleanQueries = Array.isArray(queries)
      ? queries.map((item: unknown) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean).slice(0, 3)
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
    return res.json(comparison);
  } catch (err) {
    return res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to fetch live platform prices.' });
  }
}
