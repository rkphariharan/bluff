import type { VercelRequest, VercelResponse } from '@vercel/node';
import { runBluffProductChat } from '../../bluff/server/services/chatAgentService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { message, history, userName, city, pincode, activeComparison } = req.body ?? {};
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
    });
    return res.json(reply);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach BLUFF chat assistant.';
    return res.status(422).json({ error: msg });
  }
}
