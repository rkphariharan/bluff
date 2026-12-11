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

export async function olaInitiateOtp(mobile: string): Promise<{ requestId: string }> {
  const res = await fetch('https://devapi.olacabs.com/v1/auth/otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'OlaApp/6.0 (Android)' },
    body: JSON.stringify({ mobile_number: mobile, country_code: '91' }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Ola OTP request failed.');
  const requestId = data.request_id as string || data.requestId as string;
  if (!requestId) throw new Error('Ola did not return request ID.');
  return { requestId };
}

export async function olaVerifyOtp(mobile: string, otp: string, requestId: string): Promise<RideProviderToken> {
  const res = await fetch('https://devapi.olacabs.com/v1/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'OlaApp/6.0 (Android)' },
    body: JSON.stringify({ mobile_number: mobile, country_code: '91', otp, request_id: requestId }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Ola OTP verification failed.');
  const token = data.access_token as string || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Ola did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}

// ── Uber OTP ──────────────────────────────────────────────────────────────────

export async function uberInitiateOtp(mobile: string): Promise<{ sessionToken: string }> {
  const res = await fetch('https://cn-geo1.uber.com/api/auth/v1/otp/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Uber/4.0 (Android)' },
    body: JSON.stringify({ phone_number: `+91${mobile}` }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Uber OTP request failed.');
  const sessionToken = data.session_token as string || data.sessionToken as string;
  if (!sessionToken) throw new Error('Uber did not return session token.');
  return { sessionToken };
}

export async function uberVerifyOtp(mobile: string, otp: string, sessionToken: string): Promise<RideProviderToken> {
  const res = await fetch('https://cn-geo1.uber.com/api/auth/v1/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Uber/4.0 (Android)' },
    body: JSON.stringify({ phone_number: `+91${mobile}`, otp, session_token: sessionToken }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Uber OTP verification failed.');
  const token = data.access_token as string || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Uber did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}

// ── Rapido OTP ────────────────────────────────────────────────────────────────

export async function rapidoInitiateOtp(mobile: string): Promise<{ requestId: string }> {
  const res = await fetch('https://api.rapido.bike/api/v1/auth/otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Rapido/5.0 (Android)' },
    body: JSON.stringify({ mobile_number: mobile }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Rapido OTP request failed.');
  const requestId = data.request_id as string || data.requestId as string || 'rapido-otp';
  return { requestId };
}

export async function rapidoVerifyOtp(mobile: string, otp: string, requestId: string): Promise<RideProviderToken> {
  const res = await fetch('https://api.rapido.bike/api/v1/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Rapido/5.0 (Android)' },
    body: JSON.stringify({ mobile_number: mobile, otp, request_id: requestId }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Rapido OTP verification failed.');
  const token = data.access_token as string || (data.data as Record<string, unknown>)?.access_token as string;
  if (!token) throw new Error('Rapido did not return auth token.');
  return { token, mobile, savedAt: new Date() };
}
