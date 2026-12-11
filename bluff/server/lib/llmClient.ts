export type LlmContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface StructuredLlmRequest {
  systemInstruction: string;
  userContent: string | LlmContentPart[];
  temperature?: number;
  maxTokens?: number;
  audioInline?: { data: string; mimeType: string };
}

export function readAzureOpenAiConfig(): { endpoint: string; apiKey: string; deployment: string } | null {
  const endpoint = (process.env.AZURE_OPENAI_ENDPOINT ?? '').trim().replace(/^['\"]|['\"]$/g, '').trim();
  const apiKey = (process.env.AZURE_OPENAI_API_KEY ?? '').trim().replace(/^['\"]|['\"]$/g, '').trim();
  const deployment = (process.env.AZURE_OPENAI_DEPLOYMENT ?? '').trim().replace(/^['\"]|['\"]$/g, '').trim();
  if (!endpoint || !apiKey || !deployment) return null;
  return { endpoint, apiKey, deployment };
}

export function isAzureOpenAiConfigured(): boolean {
  return readAzureOpenAiConfig() !== null;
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

export async function generateStructuredJson<T>(req: StructuredLlmRequest): Promise<T> {
  const config = readAzureOpenAiConfig();
  if (!config) throw new Error('Azure OpenAI is not configured. Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, and AZURE_OPENAI_DEPLOYMENT.');

  const userContentText = Array.isArray(req.userContent)
    ? req.userContent
        .map((p) => (p.type === 'text' ? p.text : `[image: ${p.image_url.url.slice(0, 60)}]`))
        .join('\n')
    : req.userContent;

  const messages = [
    {
      role: 'system',
      content: `${req.systemInstruction}\n\nCRITICAL OUTPUT FORMAT: Respond with ONLY valid JSON. No markdown, no commentary outside JSON.`,
    },
    { role: 'user', content: userContentText },
  ];

  const url = `${config.endpoint.replace(/\/$/, '')}/openai/deployments/${config.deployment}/chat/completions?api-version=2024-02-01`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': config.apiKey,
    },
    body: JSON.stringify({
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
    throw new Error(`Azure OpenAI HTTP ${response.status}: non-JSON response`);
  }

  if (!response.ok) {
    const errObj = parsed.error as Record<string, unknown> | undefined;
    const msg =
      (errObj && typeof errObj.message === 'string' && errObj.message) ||
      `Azure OpenAI HTTP ${response.status}`;
    const err = new Error(`Azure OpenAI: ${msg}`) as Error & { status?: number };
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }

  const choices = parsed.choices as Array<{ message?: { content?: string | null } }> | undefined;
  const content = choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Azure OpenAI returned empty content.');
  }

  return extractJsonFromLlmText<T>(content.trim());
}
