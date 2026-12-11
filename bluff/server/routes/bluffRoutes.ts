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
} from '../services/authService.ts';
import { runBluffProductChat } from '../services/chatAgentService.ts';
import { searchNewsExa, getProductDetailsExa } from '../services/exaService.ts';
import { analyzeMultimodalSearch } from '../services/multimodalService.ts';
import { evaluateHealthKeeperBasic } from '../services/healthService.ts';
import { fetchDynamicModels } from '../services/modelsService.ts';
import { isAzureOpenAiConfigured } from '../lib/llmClient.ts';
import {
  swiggyInitiateOtp, swiggyVerifyOtp,
  zomatoInitiateOtp, zomatoVerifyOtp,
  saveProviderToken, getProviderToken, deleteProviderToken,
  type FoodProvider,
} from '../services/providerAuthService.ts';
import { compareFoodPrices } from '../services/foodService.ts';
import {
  olaInitiateOtp, olaVerifyOtp,
  uberInitiateOtp, uberVerifyOtp,
  rapidoInitiateOtp, rapidoVerifyOtp,
  saveRideToken, getRideToken, deleteRideToken,
  type RideProvider,
} from '../services/rideAuthService.ts';
import { compareRideFares, searchAddress } from '../services/rideService.ts';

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
  if (lower.includes('azure openai is not configured') || lower.includes('no llm configured')) {
    return {
      status: 400,
      message: 'Azure OpenAI is not configured. Add AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, and AZURE_OPENAI_DEPLOYMENT in environment variables.',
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
      message: 'LLM API key was rejected. Check AZURE_OPENAI_API_KEY in environment variables.',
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
  res.json({
    status: 'ok',
    service: 'bluff-api',
    azureOpenAiConfigured: isAzureOpenAiConfigured(),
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

bluffRouter.get('/news/search', async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    const results = await searchNewsExa(query);
    res.json(results);
  } catch (err) {
    const formatted = formatApiError(err, 'Failed to fetch news.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.get('/product/details', async (req, res) => {
  try {
    const product = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!product) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }
    const details = await getProductDetailsExa(product);
    res.json(details);
  } catch (err) {
    const formatted = formatApiError(err, 'Failed to fetch product details.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

bluffRouter.post('/search/models', async (req, res) => {
  try {
    const { brand, productType, vertical } = req.body ?? {};
    if (!brand || !productType) {
      res.status(400).json({ error: 'brand and productType are required.' });
      return;
    }
    const models = await fetchDynamicModels(
      String(brand).trim(),
      String(productType).trim(),
      vertical === 'qcom' ? 'qcom' : 'ecom'
    );
    res.json(models);
  } catch (err) {
    const formatted = formatApiError(err, 'Failed to fetch models.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// ── Food routes ───────────────────────────────────────────────────────────────

async function getAuthUserFromReq(req: any) {
  const authHeader = req.headers.authorization ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  return verifySessionToken(token);
}

bluffRouter.get('/food/status', async (req, res) => {
  const user = await getAuthUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const [swiggy, zomato] = await Promise.all([
    getProviderToken(user.id, 'swiggy'),
    getProviderToken(user.id, 'zomato'),
  ]);
  return res.json({
    swiggy: swiggy ? { connected: true, mobile: swiggy.mobile, savedAt: swiggy.savedAt } : { connected: false },
    zomato: zomato ? { connected: true, mobile: zomato.mobile, savedAt: zomato.savedAt } : { connected: false },
  });
});

bluffRouter.post('/food/auth/initiate', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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
});

bluffRouter.post('/food/auth/verify', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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
});

bluffRouter.delete('/food/auth/disconnect', async (req, res) => {
  const user = await getAuthUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const { provider } = req.body ?? {};
  if (provider !== 'swiggy' && provider !== 'zomato') return res.status(400).json({ error: 'Invalid provider.' });
  await deleteProviderToken(user.id, provider as FoodProvider);
  return res.json({ success: true });
});

bluffRouter.post('/food/compare', async (req, res) => {
  const user = await getAuthUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const { query, lat, lon } = req.body ?? {};
  if (!query) return res.status(400).json({ error: 'query is required.' });
  try {
    const result = await compareFoodPrices(user.id, String(query).trim(), typeof lat === 'number' ? lat : 12.9716, typeof lon === 'number' ? lon : 77.5946);
    return res.json(result);
  } catch (err) {
    return res.status(422).json({ error: err instanceof Error ? err.message : 'Food comparison failed.' });
  }
});

// ── Ride routes ───────────────────────────────────────────────────────────────

bluffRouter.get('/ride/status', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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
});

bluffRouter.get('/ride/address', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  if (!q) return res.status(400).json({ error: 'q is required.' });
  try {
    const suggestions = await searchAddress(q, city);
    return res.json(suggestions);
  } catch (err) {
    return res.status(422).json({ error: err instanceof Error ? err.message : 'Address search failed.' });
  }
});

bluffRouter.post('/ride/auth/initiate', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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
});

bluffRouter.post('/ride/auth/verify', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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
});

bluffRouter.delete('/ride/auth/disconnect', async (req, res) => {
  const user = await getAuthUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const { provider } = req.body ?? {};
  if (!['ola', 'uber', 'rapido'].includes(provider)) return res.status(400).json({ error: 'Invalid provider.' });
  await deleteRideToken(user.id, provider as RideProvider);
  return res.json({ success: true });
});

bluffRouter.post('/ride/compare', async (req, res) => {
  const user = await getAuthUserFromReq(req);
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

