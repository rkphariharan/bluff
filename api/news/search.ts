import { searchNewsExa } from '../../bluff/server/services/exaService.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) return res.status(400).json({ error: 'Search query is required.' });
    const results = await searchNewsExa(query);
    res.json(results);
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to fetch news.' });
  }
}
