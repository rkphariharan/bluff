import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifySessionToken } from '../../bluff/server/services/authService.js';
import { connectMongo } from '../../bluff/server/services/mongoService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    await connectMongo();
    const authHeader = (req.headers.authorization as string) ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Authentication required.' });
    const user = await verifySessionToken(token);
    if (!user) return res.status(401).json({ error: 'Session expired or invalid.' });
    return res.json({ user });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Server error.' });
  }
}
