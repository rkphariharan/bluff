import type {
  BluffUser,
  ChatAgentResponse,
  ComparisonResponse,
  HealthKeeperBasicInput,
  HealthKeeperEvaluation,
  IntentAnalysisResponse,
  MultimodalSearchResponse,
  ReverseLocationResponse,
} from '../types/bluff';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithWarmupRetry(
  url: string,
  options: RequestInit,
  fallbackError: string
): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';

    if (contentType.includes('text/html') && attempt < 2) {
      const preview = await res.clone().text();
      if (preview.includes('Starting Server')) {
        await sleep(2000);
        continue;
      }
    }
    return res;
  }
  throw new Error(fallbackError);
}

async function parseApiResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const isHtml = rawText.trim().startsWith('<');
    const htmlMessage =
      res.status === 403
        ? 'Preview proxy blocked the API request (HTTP 403 HTML). Click "Open in new tab" on the preview toolbar (or allow cookies for this preview) and refresh.'
        : `Server returned an HTML error page (HTTP ${res.status}). Please refresh or check that the backend server is running.`;
    const message =
      (parsed && typeof parsed.error === 'string' && parsed.error) ||
      (isHtml ? htmlMessage : fallbackError);
    throw new Error(message);
  }

  if (!parsed) {
    const trimmed = rawText.trim();
    if (trimmed.startsWith('<')) {
      const titleMatch = rawText.match(/<title[^>]*>([^<]+)<\/title>/i);
      const htmlTitle = titleMatch ? titleMatch[1].trim() : 'HTML page';
      throw new Error(
        `API returned "${htmlTitle}" (HTTP ${res.status}${res.redirected ? ', redirected' : ''}) instead of JSON. Please wait a few seconds and try again.`
      );
    }
    throw new Error(fallbackError);
  }

  return parsed as unknown as T;
}

export async function reverseGeocodeApi(
  lat: number,
  lon: number
): Promise<ReverseLocationResponse> {
  const url = `/api/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
  const res = await fetchWithWarmupRetry(url, { method: 'GET' }, 'Failed to resolve location.');
  return parseApiResponse<ReverseLocationResponse>(res, 'Failed to resolve location.');
}

export async function signupDirectApi(payload: {
  name: string;
  email?: string;
  mobile: string;
}): Promise<{ token: string; user: BluffUser }> {
  const res = await fetchWithWarmupRetry(
    '/api/auth/signup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to sign up.'
  );
  return parseApiResponse<{ token: string; user: BluffUser }>(res, 'Failed to sign up.');
}

export async function loginDirectApi(
  identifier: string
): Promise<{ token: string; user: BluffUser }> {
  const res = await fetchWithWarmupRetry(
    '/api/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    },
    'Failed to log in.'
  );
  return parseApiResponse<{ token: string; user: BluffUser }>(res, 'Failed to log in.');
}

export async function sendOtpApi(
  mobile: string,
  purpose: 'signup' | 'login'
): Promise<{ success: boolean; message: string }> {
  const res = await fetchWithWarmupRetry(
    '/api/auth/send-otp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, purpose }),
    },
    'Failed to send OTP.'
  );
  return parseApiResponse<{ success: boolean; message: string }>(res, 'Failed to send OTP.');
}

export async function verifyOtpApi(
  mobile: string,
  otp: string
): Promise<{ success: boolean; message: string }> {
  const res = await fetchWithWarmupRetry(
    '/api/auth/verify-otp',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile, otp }),
    },
    'Failed to verify OTP.'
  );
  return parseApiResponse<{ success: boolean; message: string }>(res, 'Failed to verify OTP.');
}

export async function sendBluffChatApi(payload: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  userName?: string;
  city?: string;
  pincode?: string;
  activeComparison?: ComparisonResponse | null;
}): Promise<ChatAgentResponse> {
  const res = await fetchWithWarmupRetry(
    '/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to reach BLUFF assistant.'
  );
  return parseApiResponse<ChatAgentResponse>(res, 'Failed to reach BLUFF assistant.');
}

export async function analyzeIntentApi(payload: {
  query: string;
  vertical?: 'ecom' | 'qcom';
  category?: string;
  brand?: string;
  filledSlots?: Record<string, string>;
  skippedSlots?: string[];
}): Promise<IntentAnalysisResponse> {
  const options: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
  const res = await fetchWithWarmupRetry('/api/intent/analyze', options, 'Failed to analyze product query.');
  return parseApiResponse<IntentAnalysisResponse>(res, 'Failed to analyze product query.');
}

export async function comparePricesApi(payload: {
  query: string;
  queries?: string[];
  vertical: 'ecom' | 'qcom';
  category?: string;
  brand?: string;
  attributes?: Record<string, string>;
  lat?: number;
  lon?: number;
  pincode?: string;
}): Promise<ComparisonResponse> {
  const options: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
  const res = await fetchWithWarmupRetry('/api/search/compare', options, 'Failed to fetch platform prices.');
  return parseApiResponse<ComparisonResponse>(res, 'Failed to fetch platform prices.');
}

export async function multimodalSearchApi(payload: {
  mode: 'image' | 'voice';
  imageDataUrl?: string;
  audioBase64?: string;
  audioMimeType?: string;
  transcriptHint?: string;
}): Promise<MultimodalSearchResponse> {
  const res = await fetchWithWarmupRetry(
    '/api/search/multimodal',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to process photo or voice search.'
  );
  return parseApiResponse<MultimodalSearchResponse>(res, 'Failed to process photo or voice search.');
}

export async function evaluateHealthKeeperApi(
  payload: HealthKeeperBasicInput
): Promise<HealthKeeperEvaluation> {
  const res = await fetchWithWarmupRetry(
    '/api/health-keeper/evaluate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    'Failed to evaluate Health Keeper check-in.'
  );
  return parseApiResponse<HealthKeeperEvaluation>(res, 'Failed to evaluate Health Keeper check-in.');
}

