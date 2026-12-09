import type { BluffUser } from '../types/bluff';

export async function signupDirectApi(payload: {
  name: string;
  email?: string;
  mobile: string;
}): Promise<{ token: string; user: BluffUser }> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  
  if (!res.ok) {
    const error = await res.text();
    throw new Error(error.includes('error') ? JSON.parse(error).error : 'Failed to sign up.');
  }
  
  return res.json();
}

export async function loginDirectApi(
  identifier: string
): Promise<{ token: string; user: BluffUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier }),
  });
  
  if (!res.ok) {
    const error = await res.text();
    throw new Error(error.includes('error') ? JSON.parse(error).error : 'Failed to log in.');
  }
  
  return res.json();
}

// Stub other API functions for now
export async function reverseGeocodeApi(lat: number, lon: number): Promise<any> {
  throw new Error('Not implemented yet');
}

export async function sendBluffChatApi(payload: any): Promise<any> {
  throw new Error('Not implemented yet');
}

export async function analyzeIntentApi(payload: any): Promise<any> {
  throw new Error('Not implemented yet');
}

export async function comparePricesApi(payload: any): Promise<any> {
  throw new Error('Not implemented yet');
}

export async function multimodalSearchApi(payload: any): Promise<any> {
  throw new Error('Not implemented yet');
}

export async function evaluateHealthKeeperApi(payload: any): Promise<any> {
  throw new Error('Not implemented yet');
}
