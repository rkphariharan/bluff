import { analyzeSearchIntent } from '../../bluff/server/services/intentService.ts';

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Failed to analyze search intent.';
  const lower = raw.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('429')) return { status: 422, message: 'AI rate limit reached. Please wait a moment and try again.' };
  if (lower.includes('503') || lower.includes('unavailable')) return { status: 422, message: 'AI provider is briefly busy. Please try again.' };
  if (lower.includes('no llm configured') || lower.includes('azure openai is not configured')) return { status: 400, message: 'LLM is not configured. Check environment variables.' };
  return { status: 422, message: raw };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { query, vertical, category, brand, filledSlots, skippedSlots } = req.body ?? {};
    if (typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Please enter a product keyword or select a category.' });
    }
    const analysis = await analyzeSearchIntent({ query, vertical, category, brand, filledSlots, skippedSlots });
    res.json(analysis);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
}
