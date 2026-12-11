import { verifySessionToken } from '../../bluff/server/services/authService.ts';
import {
  swiggyInitiateOtp, swiggyVerifyOtp,
  zomatoInitiateOtp, zomatoVerifyOtp,
  saveProviderToken, getProviderToken, deleteProviderToken,
  type FoodProvider,
} from '../../bluff/server/services/providerAuthService.ts';
import { compareFoodPrices } from '../../bluff/server/services/foodService.ts';

async function getAuthUser(req: any) {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  return verifySessionToken(token);
}

export default async function handler(req: any, res: any) {
  const url: string = req.url?.split('?')[0] ?? '';
  const action = url.split('/api/food/')[1] ?? '';

  // GET /api/food/status
  if (action === 'status' && req.method === 'GET') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const [swiggy, zomato] = await Promise.all([
      getProviderToken(user.id, 'swiggy'),
      getProviderToken(user.id, 'zomato'),
    ]);
    return res.json({
      swiggy: swiggy ? { connected: true, mobile: swiggy.mobile, savedAt: swiggy.savedAt } : { connected: false },
      zomato: zomato ? { connected: true, mobile: zomato.mobile, savedAt: zomato.savedAt } : { connected: false },
    });
  }

  // POST /api/food/auth/initiate
  if (action === 'auth/initiate' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider, mobile } = req.body ?? {};
    if (!provider || !mobile) return res.status(400).json({ error: 'provider and mobile are required.' });
    if (provider !== 'swiggy' && provider !== 'zomato') return res.status(400).json({ error: 'Invalid provider.' });
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(cleanMobile)) return res.status(400).json({ error: 'Invalid mobile number.' });
    try {
      if (provider === 'swiggy') {
        const result = await swiggyInitiateOtp(cleanMobile);
        return res.json({ success: true, otpToken: result.otpToken, provider });
      } else {
        const result = await zomatoInitiateOtp(cleanMobile);
        return res.json({ success: true, requestId: result.requestId, provider });
      }
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'Failed to send OTP.' });
    }
  }

  // POST /api/food/auth/verify
  if (action === 'auth/verify' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider, mobile, otp, otpToken, requestId } = req.body ?? {};
    if (!provider || !mobile || !otp) return res.status(400).json({ error: 'provider, mobile and otp are required.' });
    const cleanMobile = String(mobile).replace(/\D/g, '').slice(-10);
    try {
      let providerToken;
      if (provider === 'swiggy') {
        if (!otpToken) return res.status(400).json({ error: 'otpToken is required for Swiggy.' });
        providerToken = await swiggyVerifyOtp(cleanMobile, String(otp), String(otpToken));
      } else if (provider === 'zomato') {
        if (!requestId) return res.status(400).json({ error: 'requestId is required for Zomato.' });
        providerToken = await zomatoVerifyOtp(cleanMobile, String(otp), String(requestId));
      } else {
        return res.status(400).json({ error: 'Invalid provider.' });
      }
      await saveProviderToken(user.id, provider as FoodProvider, providerToken);
      return res.json({ success: true, provider, mobile: cleanMobile });
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'OTP verification failed.' });
    }
  }

  // DELETE /api/food/auth/disconnect
  if (action === 'auth/disconnect' && req.method === 'DELETE') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { provider } = req.body ?? {};
    if (provider !== 'swiggy' && provider !== 'zomato') return res.status(400).json({ error: 'Invalid provider.' });
    await deleteProviderToken(user.id, provider as FoodProvider);
    return res.json({ success: true });
  }

  // POST /api/food/compare
  if (action === 'compare' && req.method === 'POST') {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const { query, lat, lon } = req.body ?? {};
    if (!query) return res.status(400).json({ error: 'query is required.' });
    const resolvedLat = typeof lat === 'number' ? lat : 12.9716;
    const resolvedLon = typeof lon === 'number' ? lon : 77.5946;
    try {
      const result = await compareFoodPrices(user.id, String(query).trim(), resolvedLat, resolvedLon);
      return res.json(result);
    } catch (err) {
      return res.status(422).json({ error: err instanceof Error ? err.message : 'Food comparison failed.' });
    }
  }

  return res.status(404).json({ error: 'Not found.' });
}
