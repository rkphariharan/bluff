import { verifySessionToken } from '../../bluff/server/services/authService.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  const user = await verifySessionToken(token);
  if (!user) return res.status(401).json({ error: 'Session expired or invalid.' });
  res.json({ user });
}
