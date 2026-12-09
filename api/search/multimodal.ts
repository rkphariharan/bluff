import type { VercelRequest, VercelResponse } from '@vercel/node';
import { analyzeMultimodalSearch } from '../../bluff/server/services/multimodalService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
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
    return res.json(result);
  } catch (err) {
    return res.status(422).json({ error: err instanceof Error ? err.message : 'Unable to recognize product from media.' });
  }
}
