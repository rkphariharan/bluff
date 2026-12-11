import { runBluffProductChat } from '../../bluff/server/services/chatAgentService.ts';

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unable to reach BLUFF chat assistant.';
  const lower = raw.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('429')) return { status: 422, message: 'AI rate limit reached. Please wait a moment and try again.' };
  if (lower.includes('503') || lower.includes('unavailable')) return { status: 422, message: 'AI provider is briefly busy. Please try again.' };
  if (lower.includes('no llm configured') || lower.includes('azure openai is not configured')) return { status: 400, message: 'LLM is not configured. Check environment variables.' };
  return { status: 422, message: raw };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { message, history, userName, city, pincode, activeComparison, lastHealthEval, recentReviews } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please type a product question or message.' });
    }
    if (message.length > 1000) {
      return res.status(400).json({ error: 'Message is too long (max 1000 characters).' });
    }
    const reply = await runBluffProductChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      userName: typeof userName === 'string' ? userName.slice(0, 80) : undefined,
      city: typeof city === 'string' ? city.slice(0, 80) : undefined,
      pincode: typeof pincode === 'string' ? pincode.slice(0, 6) : undefined,
      activeComparison: activeComparison ?? null,
      lastHealthEval: lastHealthEval ?? null,
      recentReviews: Array.isArray(recentReviews) ? recentReviews.slice(0, 10) : null,
    });
    res.json(reply);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
}
