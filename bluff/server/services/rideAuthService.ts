import { getDb } from './mongoService.ts';

export type RideProvider = 'ola' | 'uber' | 'rapido';

export interface RideProviderToken {
  token: string;
  refreshToken?: string;
  mobile: string;
  savedAt: Date;
}

export async function getRideToken(userId: string, provider: RideProvider): Promise<RideProviderToken | null> {
  try {
    const db = await getDb();
    const user = await db.collection('users').findOne({ id: userId });
    if (!user) return null;
    const tokens = user.rideTokens as Record<string, RideProviderToken> | undefined;
    return tokens?.[provider] ?? null;
  } catch { return null; }
}

export async function saveRideToken(userId: string, provider: RideProvider, token: RideProviderToken): Promise<void> {
  const db = await getDb();
  await db.collection('users').updateOne(
    { id: userId },
    { $set: { [`rideTokens.${provider}`]: token, updated_at: new Date() } }
  );
}

export async function deleteRideToken(userId: string, provider: RideProvider): Promise<void> {
  const db = await getDb();
  await db.collection('users').updateOne(
    { id: userId },
    { $unset: { [`rideTokens.${provider}`]: '' }, $set: { updated_at: new Date() } }
  );
}

// ── Ola OTP ───────────────────────────────────────────────────────────────────
// Ola consumer app API

export async function olaInitiateOtp(mobile: string): Promise<{ requestId: string }> {
  const res = await fetch('https://user.olacabs.com/user/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.olacabs.com',
      'Referer': 'https://www.olacabs.com/',
    },
    body: JSON.stringify({ mobile_number: `+91${mobile}`, channel: 'sms' }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Ola OTP request failed.');
  const requestId = data.request_id as string || data.requestId as string || data.otp_request_id as string || `ola-${Date.now()}`;
  return { requestId };
}

export async function olaVerifyOtp(mobile: string, otp: string, requestId: string): Promise<RideProviderToken> {
  const res = await fetch('https://user.olacabs.com/user/login/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.olacabs.com',
      'Referer': 'https://www.olacabs.com/',
    },
    body: JSON.stringify({ mobile_number: `+91${mobile}`, otp, request_id: requestId }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Ola OTP verification failed.');
  const token = data.access_token as string
    || data.token as string
    || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Ola did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}

// ── Uber OTP ──────────────────────────────────────────────────────────────────
// Uber India API

export async function uberInitiateOtp(mobile: string): Promise<{ sessionToken: string }> {
  const res = await fetch('https://auth.uber.com/v2/authorize/otp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'x-uber-device-language': 'en',
      'x-uber-device-os': 'android',
    },
    body: JSON.stringify({
      phone_number: `+91${mobile}`,
      country_code: 'IN',
      client_id: 'rides',
    }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Uber OTP request failed.');
  const sessionToken = data.session_token as string
    || data.sessionToken as string
    || data.token as string
    || `uber-${Date.now()}`;
  return { sessionToken };
}

export async function uberVerifyOtp(mobile: string, otp: string, sessionToken: string): Promise<RideProviderToken> {
  const res = await fetch('https://auth.uber.com/v2/authorize/otp/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'x-uber-device-language': 'en',
      'x-uber-device-os': 'android',
    },
    body: JSON.stringify({ phone_number: `+91${mobile}`, otp, session_token: sessionToken }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Uber OTP verification failed.');
  const token = data.access_token as string
    || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Uber did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}

// ── Rapido OTP ────────────────────────────────────────────────────────────────
// Rapido consumer app API

export async function rapidoInitiateOtp(mobile: string): Promise<{ requestId: string }> {
  const res = await fetch('https://api.rapido.bike/api/v1/user/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://rapido.bike',
      'Referer': 'https://rapido.bike/',
    },
    body: JSON.stringify({ mobile_number: mobile, country_code: '+91' }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Rapido OTP request failed.');
  const requestId = data.request_id as string || data.requestId as string || `rapido-${Date.now()}`;
  return { requestId };
}

export async function rapidoVerifyOtp(mobile: string, otp: string, requestId: string): Promise<RideProviderToken> {
  const res = await fetch('https://api.rapido.bike/api/v1/user/login/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://rapido.bike',
      'Referer': 'https://rapido.bike/',
    },
    body: JSON.stringify({ mobile_number: mobile, otp, request_id: requestId }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Rapido OTP verification failed.');
  const token = data.access_token as string
    || data.token as string
    || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Rapido did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}
