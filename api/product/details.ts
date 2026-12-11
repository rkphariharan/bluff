import { getProductDetailsExa } from '../../bluff/server/services/exaService.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const product = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!product) return res.status(400).json({ error: 'Product name is required.' });
    const details = await getProductDetailsExa(product);
    res.json(details);
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to fetch product details.' });
  }
}
