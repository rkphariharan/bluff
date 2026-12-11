import { verifySessionToken } from '../../bluff/server/services/authService.ts';
import {
  olaInitiateOtp, olaVerifyOtp,
  uberInitiateOtp, uberVerifyOtp,
  rapidoInitiateOtp, rapidoVerifyOtp,
  saveRideToken, getRideToken, deleteRideToken,
  type RideProvider,
} from '../../bluff/server/services/rideAuthService.ts';
import { compareRideFares, searchAddress } from '../../bluff/server/services/rideService.ts';

async function getAuthUser(req: any) {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  return verifySessionToken(token);
}

export default async function handler(req: any, res: any) {
  const url: string = req.url?.split('?')[0] ?? '';
  const action = url.split('/api/ride/')[1] ?? '';

  // GET /api/ride/status
  if (action === 'status' && req.method === 'GET') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const [ola, uber, rapido] = await Promise.all([
      getRideToken(user.id, 'ola'),
      getRideToken(user.id, 'uber'),
      getRideToken(user.id, 'rapido'),
    ]);
    return res.json({
      ola: ola ? { connected: true, mobile: ola.mobile } : { connected: false },
      uber: uber ? { connected: true, mobile: uber.mobile } : { connected: false },
      rapido: rapido ? { connected: true, mobile: rapido.mobile } : { connected: false },
    });
  }

  // GET /api/ride/address?q=...&city=...
  if (action === 'address' && req.method === 'GET') {
    const q = typeof req.query?.q === 'string' ? req.query.q.trim() : '';
    const city = typeof req.query?.city === 'string' ? req.query.city.trim() : '';
    if (!q) return res.status(400).json({ error: 'q is required.' });
    try {
      const suggestions = await searchAddress(q, city);
      return res.json(suggestions);
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'Address search failed.' });
    }
  }

  // POST /api/ride/auth/initiate
  if (action === 'auth/initiate' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider, mobile } = req.body ?? {};
    if (!provider || !mobile) return res.status(400).json({ error: 'provider and mobile are required.' });
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(cleanMobile)) return res.status(400).json({ error: 'Invalid mobile number.' });
    try {
      if (provider === 'ola') {
        const r = await olaInitiateOtp(cleanMobile);
        return res.json({ success: true, requestId: r.requestId, provider });
      } else if (provider === 'uber') {
        const r = await uberInitiateOtp(cleanMobile);
        return res.json({ success: true, sessionToken: r.sessionToken, provider });
      } else if (provider === 'rapido') {
        const r = await rapidoInitiateOtp(cleanMobile);
        return res.json({ success: true, requestId: r.requestId, provider });
      }
      return res.status(400).json({ error: 'Invalid provider. Use ola, uber, or rapido.' });
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to send OTP.' });
    }
  }

  // POST /api/ride/auth/verify
  if (action === 'auth/verify' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider, mobile, otp, requestId, sessionToken } = req.body ?? {};
    if (!provider || !mobile || !otp) return res.status(400).json({ error: 'provider, mobile and otp are required.' });
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    try {
      let rideToken;
      if (provider === 'ola') {
        rideToken = await olaVerifyOtp(cleanMobile, String(otp), String(requestId ?? ''));
      } else if (provider === 'uber') {
        rideToken = await uberVerifyOtp(cleanMobile, String(otp), String(sessionToken ?? ''));
      } else if (provider === 'rapido') {
        rideToken = await rapidoVerifyOtp(cleanMobile, String(otp), String(requestId ?? ''));
      } else {
        return res.status(400).json({ error: 'Invalid provider.' });
      }
      await saveRideToken(user.id, provider as RideProvider, rideToken);
      return res.json({ success: true, provider, mobile: cleanMobile });
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'OTP verification failed.' });
    }
  }

  // DELETE /api/ride/auth/disconnect
  if (action === 'auth/disconnect' && req.method === 'DELETE') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider } = req.body ?? {};
    if (!['ola', 'uber', 'rapido'].includes(provider)) return res.status(400).json({ error: 'Invalid provider.' });
    await deleteRideToken(user.id, provider as RideProvider);
    return res.json({ success: true });
  }

  // POST /api/ride/compare
  if (action === 'compare' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { pickupLat, pickupLon, dropLat, dropLon, fromName, toName } = req.body ?? {};
    if (!pickupLat || !pickupLon || !dropLat || !dropLon) {
      return res.status(400).json({ error: 'pickupLat, pickupLon, dropLat, dropLon are required.' });
    }
    try {
      const result = await compareRideFares(
        user.id,
        Number(pickupLat), Number(pickupLon),
        Number(dropLat), Number(dropLon),
        String(fromName ?? ''), String(toName ?? '')
      );
      return res.json(result);
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'Ride comparison failed.' });
    }
  }

  return res.status(404).json({ error: 'Not found.' });
}
