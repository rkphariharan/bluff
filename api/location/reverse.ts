import type { VercelRequest, VercelResponse } from '@vercel/node';
import { reverseGeocodeCoords } from '../../bluff/server/services/locationService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
  }
  const resolved = await reverseGeocodeCoords(lat, lon);
  return res.json(resolved);
}
