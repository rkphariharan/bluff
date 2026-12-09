import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loginDirectUser } from '../../bluff/server/services/authService.js';
import { connectMongo } from '../../bluff/server/services/mongoService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    await connectMongo();
    const { identifier } = req.body ?? {};
    if (typeof identifier !== 'string') {
      return res.status(400).json({ error: 'Mobile number is required.' });
    }
    const result = await loginDirectUser(identifier);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to log in.' });
  }
}
