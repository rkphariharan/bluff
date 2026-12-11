import { getDb } from './mongoService.ts';

export type FoodProvider = 'swiggy' | 'zomato';

export interface ProviderToken {
  token: string;
  refreshToken?: string;
  mobile: string;
  savedAt: Date;
  expiresAt?: Date;
}

// ── MongoDB token CRUD ────────────────────────────────────────────────────────

export async function getProviderToken(userId: string, provider: FoodProvider): Promise<ProviderToken | null> {
  try {
    const db = await getDb();
    const user = await db.collection('users').findOne({ id: userId });
    if (!user) return null;
    const tokens = user.providerTokens as Record<string, ProviderToken> | undefined;
    return tokens?.[provider] ?? null;
  } catch {
    return null;
  }
}

export async function saveProviderToken(userId: string, provider: FoodProvider, token: ProviderToken): Promise<void> {
  const db = await getDb();
  await db.collection('users').updateOne(
    { id: userId },
    { $set: { [`providerTokens.${provider}`]: token, updated_at: new Date() } }
  );
}

export async function deleteProviderToken(userId: string, provider: FoodProvider): Promise<void> {
  const db = await getDb();
  await db.collection('users').updateOne(
    { id: userId },
    { $unset: { [`providerTokens.${provider}`]: '' }, $set: { updated_at: new Date() } }
  );
}

// ── Swiggy OTP flow ───────────────────────────────────────────────────────────
// Swiggy consumer app API (reverse-engineered from Android app)

export async function swiggyInitiateOtp(mobile: string): Promise<{ otpToken: string }> {
  const res = await fetch('https://prod-api.swiggy.com/dapi/auth/signin-with-otp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.swiggy.com',
      'Referer': 'https://www.swiggy.com/',
    },
    body: JSON.stringify({ mobile }),
  });
  const data = await res.json() as Record<string, unknown>;
  // statusCode 0 = success in Swiggy's API
  if (data.statusCode !== 0) {
    throw new Error((data.message as string) || 'Swiggy OTP request failed.');
  }
  const otpToken = (data.data as Record<string, unknown>)?.otpToken as string;
  if (!otpToken) throw new Error('Swiggy did not return OTP token.');
  return { otpToken };
}

export async function swiggyVerifyOtp(mobile: string, otp: string, otpToken: string): Promise<ProviderToken> {
  const res = await fetch('https://prod-api.swiggy.com/dapi/auth/otp-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.swiggy.com',
      'Referer': 'https://www.swiggy.com/',
    },
    body: JSON.stringify({ mobile, otp, otpToken }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (data.statusCode !== 0) {
    throw new Error((data.message as string) || 'Swiggy OTP verification failed.');
  }
  const d = data.data as Record<string, unknown>;
  // Swiggy returns tid (token id) as the session token
  const token = d?.tid as string || d?.token as string || d?.access_token as string;
  if (!token) throw new Error('Swiggy did not return auth token.');
  return {
    token,
    refreshToken: d?.refreshToken as string | undefined,
    mobile,
    savedAt: new Date(),
  };
}

// ── Zomato OTP flow ───────────────────────────────────────────────────────────
// Zomato web API

export async function zomatoInitiateOtp(mobile: string): Promise<{ requestId: string }> {
  const res = await fetch('https://api.zomato.com/api/v2/auth/otp/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.zomato.com',
      'Referer': 'https://www.zomato.com/',
    },
    body: JSON.stringify({ phone_number: mobile, country_code: '+91' }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Zomato OTP request failed.');
  const requestId = (data.data as Record<string, unknown>)?.request_id as string || data.request_id as string;
  if (!requestId) throw new Error('Zomato did not return request ID.');
  return { requestId };
}

export async function zomatoVerifyOtp(mobile: string, otp: string, requestId: string): Promise<ProviderToken> {
  const res = await fetch('https://api.zomato.com/api/v2/auth/otp/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
      'Origin': 'https://www.zomato.com',
      'Referer': 'https://www.zomato.com/',
    },
    body: JSON.stringify({ phone_number: mobile, country_code: '+91', otp, request_id: requestId }),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error((data.message as string) || 'Zomato OTP verification failed.');
  const token = data.access_token as string
    || (data.data as Record<string, unknown>)?.access_token as string
    || (data.data as Record<string, unknown>)?.token as string;
  if (!token) throw new Error('Zomato did not return auth token.');
  return {
    token,
    mobile,
    savedAt: new Date(),
  };
}
