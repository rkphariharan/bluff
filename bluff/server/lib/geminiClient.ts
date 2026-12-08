import { GoogleGenAI } from '@google/genai';

let cachedStandardClient: GoogleGenAI | null = null;
let cachedStandardBetaClient: GoogleGenAI | null = null;
let cachedVertexClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
let cachedMode: 'standard' | 'standard_beta' | 'vertex' = 'standard';

export function readGeminiApiKey(): string {
  const rawKey = (process.env.GEMINI_API_KEY ?? '')
    .trim()
    .replace(/^GEMINI_API_KEY\s*=\s*/i, '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
  if (!rawKey || rawKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return rawKey;
}

function resetCacheIfKeyChanged(apiKey: string) {
  if (cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedStandardClient = null;
    cachedStandardBetaClient = null;
    cachedVertexClient = null;
    cachedMode = 'standard';
  }
}

function buildClient(mode: 'standard' | 'standard_beta' | 'vertex', apiKey: string): GoogleGenAI {
  if (mode === 'vertex') {
    if (!cachedVertexClient) {
      cachedVertexClient = new GoogleGenAI({
        vertexai: true,
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return cachedVertexClient;
  }

  if (mode === 'standard_beta') {
    if (!cachedStandardBetaClient) {
      cachedStandardBetaClient = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return cachedStandardBetaClient;
  }

  if (!cachedStandardClient) {
    cachedStandardClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedStandardClient;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = readGeminiApiKey();
  resetCacheIfKeyChanged(apiKey);
  return buildClient(cachedMode, apiKey);
}

export async function runWithGeminiClient<T>(
  operation: (ai: GoogleGenAI) => Promise<T>
): Promise<T> {
  const apiKey = readGeminiApiKey();
  resetCacheIfKeyChanged(apiKey);

  const modesToTry: Array<'standard' | 'standard_beta' | 'vertex'> =
    cachedMode === 'standard'
      ? ['standard', 'standard_beta', 'vertex']
      : [cachedMode, 'standard', 'standard_beta', 'vertex'];

  const uniqueModes = Array.from(new Set(modesToTry));
  const errors: Array<{ mode: string; message: string }> = [];

  for (const mode of uniqueModes) {
    const client = buildClient(mode, apiKey);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await operation(client);
        cachedMode = mode;
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTransientOverload =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.toLowerCase().includes('high demand');

        if (isTransientOverload && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
          continue;
        }

        errors.push({ mode, message: msg.slice(0, 320) });

        const retryableAuthOrVersion =
          msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
          msg.includes('API_KEY_SERVICE_BLOCKED') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('API key not valid') ||
          msg.includes('UNAUTHENTICATED') ||
          msg.includes('NOT_FOUND') ||
          msg.includes('403') ||
          msg.includes('404');

        if (!retryableAuthOrVersion) {
          throw err;
        }
        break;
      }
    }
  }

  console.warn('Gemini client endpoints rejected request:', errors);
  const summary = errors.map((e) => `[${e.mode}] ${e.message}`).join(' | ');
  throw new Error(`Gemini endpoint failure: ${summary}`);
}
