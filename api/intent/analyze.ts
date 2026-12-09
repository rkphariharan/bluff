import type { VercelRequest, VercelResponse } from '@vercel/node';
import { analyzeSearchIntent } from '../../bluff/server/services/intentService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { query, vertical, category, brand, filledSlots, skippedSlots } = req.body ?? {};
    if (typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Please enter a product keyword or select a category.' });
    }
    const analysis = await analyzeSearchIntent({ query, vertical, category, brand, filledSlots, skippedSlots });
    return res.json(analysis);
  } catch (err) {
    return res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to analyze search intent.' });
  }
}
