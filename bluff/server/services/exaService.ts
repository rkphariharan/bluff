import { generateStructuredJson } from '../lib/llmClient.ts';

const EXA_BASE = 'https://api.exa.ai';

function getExaKey(): string {
  const key = (process.env.EXA_API_KEY ?? '').trim().replace(/^['\"]|['\"]$/g, '');
  if (!key) throw new Error('EXA_API_KEY is not configured in environment variables.');
  return key;
}

async function exaPost(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${EXA_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': getExaKey() },
    body: JSON.stringify(body),
  });
  const data = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error(`Exa: ${(data?.error as string) || `HTTP ${res.status}`}`);
  return data;
}

async function summariseArticle(title: string, rawText: string): Promise<string> {
  if (!rawText || rawText.length < 40) return rawText || title;
  try {
    const result = await generateStructuredJson<{ summary: string }>({
      systemInstruction: `You are a strict news summariser. Summarise the article in EXACTLY 2 sentences. Rules:
- Do NOT add opinions, analysis, or context not in the article.
- Do NOT change the meaning or facts.
- Keep it factual and neutral.
- Return ONLY valid JSON: { "summary": "sentence1. sentence2." }`,
      userContent: `Title: ${title}\n\nContent: ${rawText.slice(0, 1200)}`,
      maxTokens: 120,
    });
    return result.summary?.trim() || rawText.slice(0, 200);
  } catch {
    return rawText.slice(0, 200);
  }
}

export interface ExaNewsArticle {
  title: string;
  url: string;
  publishedDate: string;
  source: string;
  summary: string;
  imageUrl?: string;
}

export interface ExaProductDetail {
  title: string;
  url: string;
  summary: string;
  source: string;
}

export async function searchNewsExa(query: string, numResults = 10): Promise<ExaNewsArticle[]> {
  const data = await exaPost('/search', {
    query,
    numResults,
    type: 'neural',
    category: 'news',
    useAutoprompt: true,
    contents: { text: { maxCharacters: 1500 } },
  }) as { results?: Array<Record<string, unknown>> };

  const results = data.results ?? [];

  // Summarise all articles in parallel (LLM gives faithful 2-sentence summaries)
  const articles = await Promise.all(
    results.map(async (r) => {
      const rawText = String(r.text ?? '');
      const title = String(r.title ?? '');
      const summary = await summariseArticle(title, rawText);
      let source = String(r.author ?? '');
      if (!source) {
        try { source = new URL(String(r.url ?? '')).hostname.replace('www.', ''); } catch { source = 'Unknown'; }
      }
      return {
        title,
        url: String(r.url ?? ''),
        publishedDate: String(r.publishedDate ?? ''),
        source,
        summary,
        imageUrl: typeof r.image === 'string' ? r.image : undefined,
      };
    })
  );

  return articles;
}

export async function getProductDetailsExa(productName: string, numResults = 5): Promise<ExaProductDetail[]> {
  const data = await exaPost('/search', {
    query: `${productName} review specs features India`,
    numResults,
    type: 'neural',
    useAutoprompt: true,
    contents: { text: { maxCharacters: 1500 } },
  }) as { results?: Array<Record<string, unknown>> };

  return (data.results ?? []).map((r) => {
    let source = String(r.author ?? '');
    if (!source) {
      try { source = new URL(String(r.url ?? '')).hostname.replace('www.', ''); } catch { source = 'Unknown'; }
    }
    return {
      title: String(r.title ?? ''),
      url: String(r.url ?? ''),
      summary: String(r.text ?? '').slice(0, 300),
      source,
    };
  });
}
