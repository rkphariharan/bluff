import { ThinkingLevel } from '@google/genai';
import { readGeminiApiKey, runWithGeminiClient } from './geminiClient.ts';

const APINEX_ENDPOINT = 'https://api.apinex.bond/v1/chat/completions';

const APINEX_TEXT_MODELS = [
  'free/gemini-3.8-flash',
  'free/gpt-6-luna',
  'free/gemini-4-hydrogen',
  'free/qwen-3.8-max',
  'free/glm-5.3-flash',
];

const APINEX_VISION_MODELS = [
  'free/gemini-3.8-flash',
  'free/gemini-4-hydrogen',
  'free/gpt-6-luna',
  'free/qwen-3.8-max',
];

export type LlmContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface StructuredLlmRequest {
  systemInstruction: string;
  userContent: string | LlmContentPart[];
  temperature?: number;
  maxTokens?: number;
  geminiSchema?: unknown;
  audioInline?: { data: string; mimeType: string };
}

export function readApinexApiKey(): string | null {
  const raw = (process.env.APINEX_API_KEY ?? '')
    .trim()
    .replace(/^APINEX_API_KEY\s*=\s*/i, '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
  if (!raw || raw === 'MY_APINEX_API_KEY') {
    return null;
  }
  return raw;
}

export function isApinexConfigured(): boolean {
  return readApinexApiKey() !== null;
}

export function isGeminiConfigured(): boolean {
  try {
    readGeminiApiKey();
    return true;
  } catch {
    return false;
  }
}

export function extractJsonFromLlmText<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : trimmed).trim();

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const objStart = candidate.indexOf('{');
    const objEnd = candidate.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(candidate.slice(objStart, objEnd + 1)) as T;
    }
    const arrStart = candidate.indexOf('[');
    const arrEnd = candidate.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      return JSON.parse(candidate.slice(arrStart, arrEnd + 1)) as T;
    }
    throw new Error('LLM did not return valid JSON.');
  }
}

async function callApinexChat(
  apiKey: string,
  model: string,
  req: StructuredLlmRequest
): Promise<string> {
  const messages = [
    {
      role: 'system',
      content: `${req.systemInstruction}\n\nCRITICAL OUTPUT FORMAT: Respond with ONLY valid JSON (no markdown commentary outside JSON).`,
    },
    {
      role: 'user',
      content: req.userContent,
    },
  ];

  const response = await fetch(APINEX_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: req.temperature ?? 0.2,
      max_tokens: req.maxTokens ?? 1400,
    }),
  });

  const bodyText = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(bodyText) as Record<string, unknown>;
  } catch {
    throw new Error(`APInex HTTP ${response.status}: non-JSON response`);
  }

  if (!response.ok) {
    const errObj = parsed.error as Record<string, unknown> | undefined;
    const msg =
      (errObj && typeof errObj.message === 'string' && errObj.message) ||
      `APInex HTTP ${response.status}`;
    const err = new Error(`APInex (${model}): ${msg}`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  const choices = parsed.choices as Array<{ message?: { content?: string | null } }> | undefined;
  const content = choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error(`APInex (${model}) returned empty content.`);
  }
  return content.trim();
}

async function callGeminiFallback(req: StructuredLlmRequest): Promise<string> {
  const buildConfig = (useLite: boolean) => ({
    ...(useLite ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
    systemInstruction: req.systemInstruction,
    responseMimeType: 'application/json',
    ...(req.geminiSchema ? { responseSchema: req.geminiSchema } : {}),
  });

  let contents: unknown;
  if (req.audioInline) {
    contents = [
      {
        inlineData: {
          mimeType: req.audioInline.mimeType,
          data: req.audioInline.data,
        },
      },
      typeof req.userContent === 'string'
        ? req.userContent
        : req.userContent.map((p) => (p.type === 'text' ? p.text : '')).join('\n'),
    ];
  } else if (Array.isArray(req.userContent)) {
    contents = req.userContent.map((part) => {
      if (part.type === 'text') return part.text;
      const match = part.image_url.url.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        return { inlineData: { mimeType: match[1], data: match[2] } };
      }
      return part.image_url.url;
    });
  } else {
    contents = req.userContent;
  }

  const exec = (model: string, lite: boolean) =>
    runWithGeminiClient((ai) =>
      ai.models.generateContent({
        model,
        contents: contents as never,
        config: buildConfig(lite) as never,
      })
    );

  let response;
  try {
    response = await exec('gemini-4-hydrogen', false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isOverload =
      msg.includes('503') || msg.includes('UNAVAILABLE') || msg.toLowerCase().includes('high demand');
    if (!isOverload) throw err;
    response = await exec('gemini-3.1-flash-lite', true);
  }

  return (response.text ?? '{}').trim();
}

export async function generateStructuredJson<T>(req: StructuredLlmRequest): Promise<T> {
  const apinexKey = readApinexApiKey();
  const hasImage =
    Array.isArray(req.userContent) && req.userContent.some((p) => p.type === 'image_url');
  const apinexErrors: string[] = [];

  if (apinexKey && !req.audioInline) {
    const candidates = hasImage ? APINEX_VISION_MODELS : APINEX_TEXT_MODELS;
    for (const model of candidates) {
      try {
        const text = await callApinexChat(apinexKey, model, req);
        return extractJsonFromLlmText<T>(text);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        apinexErrors.push(msg);
        const lower = msg.toLowerCase();
        // If global RPM rate limit is hit, break immediately to fallback instead of burning remaining models
        if (lower.includes('rate limit') || lower.includes('429')) {
          break;
        }
      }
    }
  }

  if (isGeminiConfigured()) {
    const text = await callGeminiFallback(req);
    return extractJsonFromLlmText<T>(text);
  }

  if (!apinexKey) {
    throw new Error(
      'APINEX_API_KEY is not configured in Settings > Secrets (and no fallback GEMINI_API_KEY is active).'
    );
  }

  throw new Error(apinexErrors[0] || 'APInex LLM request failed.');
}
