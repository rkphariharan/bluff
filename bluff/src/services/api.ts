import type { BluffUser } from '../types/bluff';

async function post(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (text.trimStart().startsWith('<')) {
    throw new Error('API server is not reachable. Make sure the backend is running.');
  }
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

async function get(path: string): Promise<unknown> {
  const res = await fetch(path);
  const text = await res.text();
  if (text.trimStart().startsWith('<')) {
    throw new Error('API server is not reachable. Make sure the backend is running.');
  }
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function signupDirectApi(payload: {
  name: string;
  email?: string;
  mobile: string;
}): Promise<{ token: string; user: BluffUser }> {
  return post('/api/auth/signup', payload) as Promise<{ token: string; user: BluffUser }>;
}

export async function loginDirectApi(
  identifier: string
): Promise<{ token: string; user: BluffUser }> {
  return post('/api/auth/login', { identifier }) as Promise<{ token: string; user: BluffUser }>;
}

export async function reverseGeocodeApi(lat: number, lon: number): Promise<any> {
  return get(`/api/location/reverse?lat=${lat}&lon=${lon}`);
}

export async function analyzeIntentApi(payload: any): Promise<any> {
  return post('/api/intent/analyze', payload);
}

export async function comparePricesApi(payload: any): Promise<any> {
  return post('/api/search/compare', payload);
}

export async function sendBluffChatApi(payload: any): Promise<any> {
  return post('/api/chat', payload);
}

export async function multimodalSearchApi(payload: any): Promise<any> {
  return post('/api/search/multimodal', payload);
}

export async function evaluateHealthKeeperApi(payload: any): Promise<any> {
  return post('/api/health-keeper/evaluate', payload);
}

export async function fetchModelsApi(brand: string, productType: string, vertical: 'ecom' | 'qcom'): Promise<any> {
  return post('/api/search/models', { brand, productType, vertical });
}

export async function searchNewsApi(query: string): Promise<any> {
  return get(`/api/news/search?q=${encodeURIComponent(query)}`);
}

export async function getProductDetailsApi(productName: string): Promise<any> {
  return get(`/api/product/details?q=${encodeURIComponent(productName)}`);
}

// Food
export async function foodStatusApi(token: string): Promise<any> {
  const res = await fetch('/api/food/status', { headers: { Authorization: `Bearer ${token}` } });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function foodAuthInitiateApi(token: string, provider: string, mobile: string): Promise<any> {
  const res = await fetch('/api/food/auth/initiate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ provider, mobile }),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function foodAuthVerifyApi(token: string, payload: { provider: string; mobile: string; otp: string; otpToken?: string; requestId?: string }): Promise<any> {
  const res = await fetch('/api/food/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function foodAuthDisconnectApi(token: string, provider: string): Promise<any> {
  const res = await fetch('/api/food/auth/disconnect', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ provider }),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function foodCompareApi(token: string, query: string, lat: number, lon: number): Promise<any> {
  const res = await fetch('/api/food/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, lat, lon }),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

// Ride
export async function rideStatusApi(token: string): Promise<any> {
  const res = await fetch('/api/ride/status', { headers: { Authorization: `Bearer ${token}` } });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function rideAddressSearchApi(q: string, city?: string): Promise<any> {
  return get(`/api/ride/address?q=${encodeURIComponent(q)}${city ? `&city=${encodeURIComponent(city)}` : ''}`);
}

export async function rideAuthInitiateApi(token: string, provider: string, mobile: string): Promise<any> {
  const res = await fetch('/api/ride/auth/initiate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ provider, mobile }),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function rideAuthVerifyApi(token: string, payload: { provider: string; mobile: string; otp: string; requestId?: string; sessionToken?: string }): Promise<any> {
  const res = await fetch('/api/ride/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function rideAuthDisconnectApi(token: string, provider: string): Promise<any> {
  const res = await fetch('/api/ride/auth/disconnect', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ provider }),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}

export async function rideCompareApi(token: string, payload: { pickupLat: number; pickupLon: number; dropLat: number; dropLon: number; fromName: string; toName: string }): Promise<any> {
  const res = await fetch('/api/ride/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid response from server.'); }
  if (!res.ok) throw new Error(data?.error ?? `Request failed (${res.status})`);
  return data;
}
