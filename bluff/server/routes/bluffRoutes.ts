import { Router } from 'express';
import { analyzeSearchIntent } from '../services/intentService.ts';
import { comparePlatformPrices } from '../services/groundingService.ts';
import {
  compareMultipleViaQuickCommerceApi,
  compareViaQuickCommerceApi,
  isQuickCommerceApiConfigured,
} from '../services/quickCommerceService.ts';
import { reverseGeocodeCoords } from '../services/locationService.ts';
import {
  loginDirectUser,
  signupDirectUser,
  verifySessionToken,
  sendOtp,
  verifyOtp,
} from '../services/authService.ts';
import { runBluffProductChat } from '../services/chatAgentService.ts';
import { analyzeMultimodalSearch } from '../services/multimodalService.ts';
import { evaluateHealthKeeperBasic } from '../services/healthService.ts';
import { isApinexConfigured } from '../lib/llmClient.ts';

export const bluffRouter = Router();

function formatApiError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : fallback;
  const lower = raw.toLowerCase();

  if (lower.includes('quickcommerce_api_key')) {
    return {
      status: 400,
      message: 'QUICKCOMMERCE_API_KEY is not set yet. Add it under Settings > Secrets in AI Studio.',
    };
  }
  if (lower.includes('quickcommerceapi')) {
    return {
      status: 422,
      message: raw,
    };
  }
  if (lower.includes('apinex_api_key')) {
    return {
      status: 400,
      message: 'APINEX_API_KEY is not set yet. Open Settings > Secrets in AI Studio and add APINEX_API_KEY.',
    };
  }
  if (lower.includes('not configured in environment secrets')) {
    return {
      status: 400,
      message: 'LLM API key is not configured yet. Add APINEX_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('rate limit') || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 422,
      message: 'AI rate limit reached briefly (15 req/min on free tier). Please wait a few seconds and tap Bluff or Send again.',
    };
  }
  if (lower.includes('402') || lower.includes('prepayment credits are depleted') || lower.includes('insufficient balance')) {
    return {
      status: 402,
      message: raw,
    };
  }
  if (lower.includes('access_token_type_unsupported') || lower.includes('api_key_invalid') || lower.includes('401')) {
    return {
      status: 400,
      message: 'LLM API key was rejected. Check APINEX_API_KEY (or GEMINI_API_KEY) in Settings > Secrets.',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 422,
      message: 'AI provider is briefly busy right now. Please tap Bluff or Send again in a moment.',
    };
  }
  return { status: 422, message: raw || fallback };
}

bluffRouter.get('/health', (_req, res) => {
  const rawKey = (process.env.GEMINI_API_KEY ?? '').trim().replace(/^['"]|['"]$/g, '');
  const keyFormat = !rawKey || rawKey === 'MY_GEMINI_API_KEY'
    ? 'missing'
    : rawKey.startsWith('AQ.')
      ? 'aq_auth_key'
      : rawKey.startsWith('AIza')
        ? 'aiza_api_key'
        : 'other_token';
  res.json({
    status: 'ok',
    service: 'bluff-api',
    apinexConfigured: isApinexConfigured(),
    keyConfigured: keyFormat !== 'missing',
    keyFormat,
    quickCommerceKeyConfigured: isQuickCommerceApiConfigured(),
  });
});

bluffRouter.get('/location/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }
  const resolved = await reverseGeocodeCoords(lat, lon);
  res.json(resolved);
});

bluffRouter.post('/auth/signup', async (req, res) => {
  try {
    const { name, email, mobile } = req.body ?? {};
    if (typeof name !== 'string' || typeof mobile !== 'string') {
      res.status(400).json({ error: 'Name and mobile number are required.' });
      return;
    }
    const result = await signupDirectUser({ name, email: typeof email === 'string' ? email : undefined, mobile });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to sign up.' });
  }
});

bluffRouter.post('/auth/login', async (req, res) => {
  try {
    const { identifier } = req.body ?? {};
    if (typeof identifier !== 'string') {
      res.status(400).json({ error: 'Mobile number is required.' });
      return;
    }
    const result = await loginDirectUser(identifier);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to log in.' });
  }
});

bluffRouter.post('/auth/send-otp', async (req, res) => {
  try {
    const { mobile, purpose } = req.body ?? {};
    if (typeof mobile !== 'string') {
      res.status(400).json({ error: 'Mobile number is required.' });
      return;
    }
    if (purpose !== 'signup' && purpose !== 'login') {
      res.status(400).json({ error: 'Invalid OTP purpose.' });
      return;
    }
    const result = await sendOtp(mobile, purpose);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to send OTP.' });
  }
});

bluffRouter.post('/auth/verify-otp', (req, res) => {
  try {
    const { mobile, otp } = req.body ?? {};
    if (typeof mobile !== 'string' || typeof otp !== 'string') {
      res.status(400).json({ error: 'Mobile number and OTP are required.' });
      return;
    }
    const result = verifyOtp(mobile, otp);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid OTP.' });
  }
});

bluffRouter.get('/auth/me', async (req, res) => {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const user = await verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  res.json({ user });
});

bluffRouter.post('/chat', async (req, res) => {
  try {
    const { message, history, userName, city, pincode, activeComparison } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please type a product question or message.' });
      return;
    }
    if (message.length > 1000) {
      res.status(400).json({ error: 'Message is too long (max 1000 characters).' });
      return;
    }

    const reply = await runBluffProductChat({
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      userName: typeof userName === 'string' ? userName.slice(0, 80) : undefined,
      city: typeof city === 'string' ? city.slice(0, 80) : undefined,
      pincode: typeof pincode === 'string' ? pincode.slice(0, 6) : undefined,
      activeComparison: activeComparison ?? null,
    });
    res.json(reply);
  } catch (err) {
    const formatted = formatApiError(err, 'Unable to reach BLUFF chat assistant.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.post('/intent/analyze', async (req, res) => {
  try {
    const { query, vertical, category, brand, filledSlots, skippedSlots } = req.body ?? {};
    if (typeof query !== 'string' || !query.trim()) {
      res.status(400).json({ error: 'Please enter a product keyword or select a category.' });
      return;
    }

    const analysis = await analyzeSearchIntent({
      query,
      vertical,
      category,
      brand,
      filledSlots,
      skippedSlots,
    });
    res.json(analysis);
  } catch (err) {
    const formatted = formatApiError(err, 'Failed to analyze search intent.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.post('/search/compare', async (req, res) => {
  try {
    const { query, queries, vertical, category, brand, attributes, lat, lon, pincode } = req.body ?? {};
    const cleanQueries = Array.isArray(queries)
      ? queries.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean).slice(0, 3)
      : [];

    if ((typeof query !== 'string' || !query.trim()) && cleanQueries.length === 0) {
      res.status(400).json({ error: 'Search query is required for price comparison.' });
      return;
    }

    const resolvedVertical: 'ecom' | 'qcom' = vertical === 'qcom' ? 'qcom' : 'ecom';
    const cleanPincode = typeof pincode === 'string' && /^\d{6}$/.test(pincode.trim())
      ? pincode.trim()
      : '560001';
    const resolvedLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 12.9716;
    const resolvedLon = typeof lon === 'number' && Number.isFinite(lon) ? lon : 77.5946;

    if (isQuickCommerceApiConfigured()) {
      const comparison =
        cleanQueries.length > 1
          ? await compareMultipleViaQuickCommerceApi(cleanQueries, {
              vertical: resolvedVertical,
              lat: resolvedLat,
              lon: resolvedLon,
              pincode: cleanPincode,
            })
          : await compareViaQuickCommerceApi({
              query: (cleanQueries[0] ?? String(query)).trim(),
              vertical: resolvedVertical,
              lat: resolvedLat,
              lon: resolvedLon,
              pincode: cleanPincode,
            });
      res.json(comparison);
      return;
    }

    const comparison = await comparePlatformPrices({
      query: (cleanQueries[0] ?? String(query)).trim(),
      vertical: resolvedVertical,
      category,
      brand,
      attributes,
      pincode: cleanPincode,
    });
    res.json(comparison);
  } catch (err) {
    const formatted = formatApiError(err, 'Failed to fetch live platform prices.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.post('/search/multimodal', async (req, res) => {
  try {
    const { mode, imageDataUrl, audioBase64, audioMimeType, transcriptHint } = req.body ?? {};
    if (mode !== 'image' && mode !== 'voice') {
      res.status(400).json({ error: 'Invalid multimodal mode.' });
      return;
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
    const formatted = formatApiError(err, 'Unable to recognize product from media.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.post('/health-keeper/evaluate', async (req, res) => {
  try {
    const body = req.body ?? {};
    const place = typeof body.place === 'string' ? body.place.trim().slice(0, 100) : 'Home / City';
    const waterLiters = Number(body.waterLiters);
    const foodNotes = typeof body.foodNotes === 'string' ? body.foodNotes.trim().slice(0, 600) : '';
    const homeCookedMeals = Number(body.homeCookedMeals);
    const outsideMeals = Number(body.outsideMeals);
    const outdoorNatureHours = Number(body.outdoorNatureHours);
    const acHours = Number(body.acHours);
    const commuteMinutes = Number(body.commuteMinutes);
    const sleepHours = Number(body.sleepHours);
    const screenHours = Number(body.screenHours);

    const evaluation = await evaluateHealthKeeperBasic({
      place: place || 'City / Home',
      waterLiters: Number.isFinite(waterLiters) ? Math.max(0, Math.min(12, waterLiters)) : 1.5,
      foodNotes,
      homeCookedMeals: Number.isFinite(homeCookedMeals) ? Math.max(0, Math.min(8, homeCookedMeals)) : 2,
      outsideMeals: Number.isFinite(outsideMeals) ? Math.max(0, Math.min(8, outsideMeals)) : 0,
      outdoorNatureHours: Number.isFinite(outdoorNatureHours) ? Math.max(0, Math.min(16, outdoorNatureHours)) : 0.5,
      acHours: Number.isFinite(acHours) ? Math.max(0, Math.min(24, acHours)) : 4,
      commuteMode:
        body.commuteMode === 'bike' ||
        body.commuteMode === 'car' ||
        body.commuteMode === 'public_transit' ||
        body.commuteMode === 'walk_wfh'
          ? body.commuteMode
          : 'walk_wfh',
      commuteMinutes: Number.isFinite(commuteMinutes) ? Math.max(0, Math.min(600, commuteMinutes)) : 20,
      sleepHours: Number.isFinite(sleepHours) ? Math.max(0, Math.min(20, sleepHours)) : 7,
      sleepRested:
        body.sleepRested === 'rested' || body.sleepRested === 'tired' || body.sleepRested === 'moderate'
          ? body.sleepRested
          : 'moderate',
      screenHours: Number.isFinite(screenHours) ? Math.max(0, Math.min(24, screenHours)) : 5,
      deviceType:
        body.deviceType === 'smartphone' ||
        body.deviceType === 'laptop' ||
        body.deviceType === 'tablet_tv' ||
        body.deviceType === 'mixed'
          ? body.deviceType
          : 'smartphone',
      checkInWindow: body.checkInWindow === 'evening' ? 'evening' : 'midday',
    });

    res.json(evaluation);
  } catch (err) {
    const formatted = formatApiError(err, 'Unable to evaluate Health Keeper check-in.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

