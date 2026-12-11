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
