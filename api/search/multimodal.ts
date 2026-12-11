import { analyzeMultimodalSearch } from '../../bluff/server/services/multimodalService.ts';

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unable to recognize product from media.';
  const lower = raw.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('429')) return { status: 422, message: 'AI rate limit reached. Please wait a moment and try again.' };
  if (lower.includes('503') || lower.includes('unavailable')) return { status: 422, message: 'AI provider is briefly busy. Please try again.' };
  return { status: 422, message: raw };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { mode, imageDataUrl, audioBase64, audioMimeType, transcriptHint } = req.body ?? {};
    if (mode !== 'image' && mode !== 'voice') {
      return res.status(400).json({ error: 'Invalid multimodal mode.' });
    }
    const result = await analyzeMultimodalSearch({
      mode,
      imageDataUrl: typeof imageDataUrl === 'string' ? imageDataUrl : undefined,
      audioBase64: typeof audioBase64 === 'string' ? audioBase64 : undefined,
      audioMimeType: typeof audioMimeType === 'string' ? audioMimeType : undefined,
      transcriptHint: typeof transcriptHint === 'string' ? transcriptHint : undefined,
    });
    res.json(result);
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
}
