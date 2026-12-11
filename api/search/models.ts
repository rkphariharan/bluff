import { fetchDynamicModels } from '../../bluff/server/services/modelsService.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { brand, productType, vertical } = req.body ?? {};
    if (!brand || !productType) return res.status(400).json({ error: 'brand and productType are required.' });
    const models = await fetchDynamicModels(
      String(brand).trim(),
      String(productType).trim(),
      vertical === 'qcom' ? 'qcom' : 'ecom'
    );
    res.json(models);
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to fetch models.' });
  }
}
