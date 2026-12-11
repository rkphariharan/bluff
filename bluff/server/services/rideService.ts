import { generateStructuredJson } from '../lib/llmClient.ts';
import { getRideToken, deleteRideToken, type RideProvider } from './rideAuthService.ts';

export interface AddressSuggestion {
  displayName: string;
  lat: number;
  lon: number;
  placeId: string;
}

export interface RideFare {
  provider: RideProvider;
  rideType: string;
  fareMin: number;
  fareMax: number;
  fareDisplay: string;
  eta: string;
  distance: string;
  duration: string;
  surge?: string;
  requiresAuth: boolean;
  url: string;
}

// ── Address autocomplete via Nominatim ────────────────────────────────────────

export async function searchAddress(query: string, city?: string): Promise<AddressSuggestion[]> {
  const q = city ? `${query}, ${city}, India` : `${query}, India`;
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=5&addressdetails=1`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BLUFF-Commerce/1.0', Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const data = await res.json() as Array<Record<string, unknown>>;
  return data.map((item, idx) => ({
    displayName: String(item.display_name ?? '').split(',').slice(0, 3).join(', '),
    lat: parseFloat(String(item.lat ?? '0')),
    lon: parseFloat(String(item.lon ?? '0')),
    placeId: String(item.place_id ?? idx),
  }));
}

// ── Ola fare estimate ─────────────────────────────────────────────────────────

async function getOlaFares(
  userId: string,
  pickupLat: number, pickupLon: number,
  dropLat: number, dropLon: number
): Promise<RideFare[]> {
  const token = await getRideToken(userId, 'ola');
  if (!token) {
    return [{ provider: 'ola', rideType: 'Ola Mini', fareMin: 0, fareMax: 0, fareDisplay: 'Connect Ola', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://www.olacabs.com/' }];
  }

  try {
    const res = await fetch(
      `https://devapi.olacabs.com/v1/products?pickup_lat=${pickupLat}&pickup_lng=${pickupLon}&drop_lat=${dropLat}&drop_lng=${dropLon}`,
      { headers: { Authorization: `Bearer ${token.token}`, 'User-Agent': 'OlaApp/6.0 (Android)' } }
    );
    if (res.status === 401 || res.status === 403) {
      await deleteRideToken(userId, 'ola');
      return [{ provider: 'ola', rideType: 'Ola', fareMin: 0, fareMax: 0, fareDisplay: 'Session expired', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://www.olacabs.com/' }];
    }
    const data = await res.json() as Record<string, unknown>;
    const categories = (data.categories as Array<Record<string, unknown>>) ?? [];
    return categories.slice(0, 4).map((cat) => {
      const fare = cat.fare as Record<string, unknown> | undefined;
      return {
        provider: 'ola' as RideProvider,
        rideType: String(cat.display_name ?? cat.id ?? 'Ola'),
        fareMin: Number(fare?.min_fare ?? cat.fare ?? 0),
        fareMax: Number(fare?.max_fare ?? cat.fare ?? 0),
        fareDisplay: fare?.min_fare ? `₹${fare.min_fare}–₹${fare.max_fare}` : `₹${cat.fare ?? '—'}`,
        eta: cat.eta ? `${cat.eta} mins` : '5-10 mins',
        distance: cat.distance ? `${(Number(cat.distance) / 1000).toFixed(1)} km` : '—',
        duration: cat.duration ? `${Math.round(Number(cat.duration) / 60)} mins` : '—',
        surge: cat.surge_multiplier && Number(cat.surge_multiplier) > 1 ? `${cat.surge_multiplier}x surge` : undefined,
        requiresAuth: false,
        url: 'https://www.olacabs.com/',
      };
    });
  } catch {
    return [];
  }
}

// ── Uber fare estimate ────────────────────────────────────────────────────────

async function getUberFares(
  userId: string,
  pickupLat: number, pickupLon: number,
  dropLat: number, dropLon: number
): Promise<RideFare[]> {
  const token = await getRideToken(userId, 'uber');
  if (!token) {
    return [{ provider: 'uber', rideType: 'UberGo', fareMin: 0, fareMax: 0, fareDisplay: 'Connect Uber', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://www.uber.com/in/en/' }];
  }

  try {
    const res = await fetch(
      `https://api.uber.com/v1.2/estimates/price?start_latitude=${pickupLat}&start_longitude=${pickupLon}&end_latitude=${dropLat}&end_longitude=${dropLon}`,
      { headers: { Authorization: `Bearer ${token.token}`, 'User-Agent': 'Uber/4.0 (Android)' } }
    );
    if (res.status === 401 || res.status === 403) {
      await deleteRideToken(userId, 'uber');
      return [{ provider: 'uber', rideType: 'Uber', fareMin: 0, fareMax: 0, fareDisplay: 'Session expired', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://www.uber.com/in/en/' }];
    }
    const data = await res.json() as Record<string, unknown>;
    const prices = (data.prices as Array<Record<string, unknown>>) ?? [];
    return prices.slice(0, 4).map((p) => ({
      provider: 'uber' as RideProvider,
      rideType: String(p.display_name ?? p.product_id ?? 'Uber'),
      fareMin: Number(p.low_estimate ?? p.estimate ?? 0),
      fareMax: Number(p.high_estimate ?? p.estimate ?? 0),
      fareDisplay: p.estimate ? String(p.estimate) : `₹${p.low_estimate}–₹${p.high_estimate}`,
      eta: p.duration ? `${Math.round(Number(p.duration) / 60)} mins` : '5-10 mins',
      distance: p.distance ? `${Number(p.distance).toFixed(1)} km` : '—',
      duration: p.duration ? `${Math.round(Number(p.duration) / 60)} mins` : '—',
      surge: p.surge_multiplier && Number(p.surge_multiplier) > 1 ? `${p.surge_multiplier}x surge` : undefined,
      requiresAuth: false,
      url: 'https://www.uber.com/in/en/',
    }));
  } catch {
    return [];
  }
}

// ── Rapido fare estimate ──────────────────────────────────────────────────────

async function getRapidoFares(
  userId: string,
  pickupLat: number, pickupLon: number,
  dropLat: number, dropLon: number
): Promise<RideFare[]> {
  const token = await getRideToken(userId, 'rapido');
  if (!token) {
    return [{ provider: 'rapido', rideType: 'Rapido Bike', fareMin: 0, fareMax: 0, fareDisplay: 'Connect Rapido', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://rapido.bike/' }];
  }

  try {
    const res = await fetch(
      `https://api.rapido.bike/api/v1/fare/estimate?pickup_lat=${pickupLat}&pickup_lng=${pickupLon}&drop_lat=${dropLat}&drop_lng=${dropLon}`,
      { headers: { Authorization: `Bearer ${token.token}`, 'User-Agent': 'Rapido/5.0 (Android)' } }
    );
    if (res.status === 401 || res.status === 403) {
      await deleteRideToken(userId, 'rapido');
      return [{ provider: 'rapido', rideType: 'Rapido', fareMin: 0, fareMax: 0, fareDisplay: 'Session expired', eta: '—', distance: '—', duration: '—', requiresAuth: true, url: 'https://rapido.bike/' }];
    }
    const data = await res.json() as Record<string, unknown>;
    const fares = (data.fares as Array<Record<string, unknown>>) ?? [(data as Record<string, unknown>)];
    return fares.slice(0, 3).map((f) => ({
      provider: 'rapido' as RideProvider,
      rideType: String(f.ride_type ?? f.type ?? 'Rapido Bike'),
      fareMin: Number(f.min_fare ?? f.fare ?? 0),
      fareMax: Number(f.max_fare ?? f.fare ?? 0),
      fareDisplay: f.fare ? `₹${f.fare}` : f.min_fare ? `₹${f.min_fare}–₹${f.max_fare}` : '—',
      eta: f.eta ? `${f.eta} mins` : '3-8 mins',
      distance: f.distance ? `${(Number(f.distance) / 1000).toFixed(1)} km` : '—',
      duration: f.duration ? `${Math.round(Number(f.duration) / 60)} mins` : '—',
      requiresAuth: false,
      url: 'https://rapido.bike/',
    }));
  } catch {
    return [];
  }
}

// ── LLM fallback fare estimate (when no tokens) ───────────────────────────────

export async function estimateFaresWithLlm(
  fromName: string, toName: string,
  distanceKm: number
): Promise<RideFare[]> {
  const parsed = await generateStructuredJson<{
    fares: Array<{
      provider: string; rideType: string; fareMin: number; fareMax: number;
      eta: string; duration: string; surge: string;
    }>;
  }>({
    systemInstruction: `You are an Indian ride-hailing fare estimator. Given a route and distance, estimate realistic fares for Ola, Uber, and Rapido in India. Use current Indian market rates. Return ONLY valid JSON.`,
    userContent: `From: ${fromName}\nTo: ${toName}\nDistance: ${distanceKm.toFixed(1)} km\n\nReturn JSON:\n{"fares": [{"provider": "ola"|"uber"|"rapido", "rideType": "string", "fareMin": number, "fareMax": number, "eta": "X mins", "duration": "X mins", "surge": ""}]}`,
    maxTokens: 600,
    temperature: 0.1,
  });

  return (parsed.fares ?? []).map((f) => ({
    provider: (f.provider === 'uber' ? 'uber' : f.provider === 'rapido' ? 'rapido' : 'ola') as RideProvider,
    rideType: f.rideType,
    fareMin: f.fareMin,
    fareMax: f.fareMax,
    fareDisplay: `₹${f.fareMin}–₹${f.fareMax}`,
    eta: f.eta,
    distance: `${distanceKm.toFixed(1)} km`,
    duration: f.duration,
    surge: f.surge || undefined,
    requiresAuth: false,
    url: f.provider === 'uber' ? 'https://www.uber.com/in/en/' : f.provider === 'rapido' ? 'https://rapido.bike/' : 'https://www.olacabs.com/',
  }));
}

// ── Main compare function ─────────────────────────────────────────────────────

export async function compareRideFares(
  userId: string,
  pickupLat: number, pickupLon: number,
  dropLat: number, dropLon: number,
  fromName: string, toName: string
): Promise<{ fares: RideFare[]; distanceKm: number; requiresAuth: string[] }> {
  // Calculate approximate distance using Haversine
  const R = 6371;
  const dLat = (dropLat - pickupLat) * Math.PI / 180;
  const dLon = (dropLon - pickupLon) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(pickupLat * Math.PI / 180) * Math.cos(dropLat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const [olaFares, uberFares, rapidoFares] = await Promise.all([
    getOlaFares(userId, pickupLat, pickupLon, dropLat, dropLon),
    getUberFares(userId, pickupLat, pickupLon, dropLat, dropLon),
    getRapidoFares(userId, pickupLat, pickupLon, dropLat, dropLon),
  ]);

  const allFares = [...olaFares, ...uberFares, ...rapidoFares];
  const requiresAuth = allFares.filter((f) => f.requiresAuth).map((f) => f.provider);

  // If all require auth, use LLM fallback
  const realFares = allFares.filter((f) => !f.requiresAuth);
  const finalFares = realFares.length > 0 ? realFares : await estimateFaresWithLlm(fromName, toName, distanceKm);

  // Sort by fareMin
  finalFares.sort((a, b) => a.fareMin - b.fareMin);

  return { fares: finalFares, distanceKm, requiresAuth: [...new Set(requiresAuth)] };
}
