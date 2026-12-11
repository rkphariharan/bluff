import { generateStructuredJson } from '../lib/llmClient.ts';

const EXA_BASE = 'https://api.exa.ai';
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

function getExaKey(): string {
  const key = (process.env.EXA_API_KEY ?? '').trim().replace(/^['"]|['"]$/g, '');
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

// ── In-memory cache ──────────────────────────────────────────────────────────
interface CacheEntry {
  data: ExaNewsArticle[];
  expiresAt: number;
}
const newsCache = new Map<string, CacheEntry>();

function getCached(key: string): ExaNewsArticle[] | null {
  const entry = newsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { newsCache.delete(key); return null; }
  return entry.data;
}

function setCache(key: string, data: ExaNewsArticle[]): void {
  newsCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}
// ─────────────────────────────────────────────────────────────────────────────

interface RawArticle {
  title: string;
  url: string;
  publishedDate: string;
  source: string;
  text: string;
  imageUrl?: string;
}

export interface NewsSource {
  url: string;
  source: string;
}

export interface ExaNewsArticle {
  title: string;
  url: string;
  publishedDate: string;
  source: string;
  summary: string;
  imageUrl?: string;
  sources: NewsSource[]; // all outlets that covered this story
}

export interface ExaProductDetail {
  title: string;
  url: string;
  summary: string;
  source: string;
}

async function deduplicateAndSummarise(articles: RawArticle[]): Promise<ExaNewsArticle[]> {
  if (articles.length === 0) return [];

  const payload = articles.map((a, i) => ({
    index: i,
    title: a.title,
    source: a.source,
    url: a.url,
    publishedDate: a.publishedDate,
    text: a.text.slice(0, 900),
  }));

  try {
    const result = await generateStructuredJson<{
      stories: Array<{
        title: string;
        summary: string;
        primaryUrl: string;
        primarySource: string;
        publishedDate: string;
        imageIndex: number;
        allSources: Array<{ url: string; source: string }>;
      }>;
    }>({
      systemInstruction: `You are a news editor. You get a list of news articles. Some articles cover the same story from different outlets (like CNN, BBC, NDTV all covering the same event).

Your job:
1. Group articles that are about the same story or event.
2. For each unique story, write ONE summary that covers all the key points from all the articles about that story.
3. Pick the best article as the primary source (most complete, most reputable).
4. List ALL outlets that covered this story in allSources.

Rules for the summary:
- Write in plain, simple English. Like you are telling a friend what happened.
- No fancy words, no AI-sounding phrases like "delve", "leverage", "multifaceted".
- EXACTLY 2 sentences. No more, no less.
- Only include facts that are in the articles. Do not add anything extra.
- Do not remove any important facts from the articles.
- Do not change what happened or who said what.

Return ONLY valid JSON:
{
  "stories": [
    {
      "title": "clear simple headline",
      "summary": "First sentence about what happened. Second sentence with key details or outcome.",
      "primaryUrl": "url of best article",
      "primarySource": "source name",
      "publishedDate": "ISO date string",
      "imageIndex": 0,
      "allSources": [
        { "url": "url1", "source": "CNN" },
        { "url": "url2", "source": "BBC" }
      ]
    }
  ]
}`,
      userContent: `Articles:\n${JSON.stringify(payload, null, 2)}`,
      maxTokens: 2000,
    });

    return (result.stories ?? []).map((s) => ({
      title: s.title,
      url: s.primaryUrl,
      publishedDate: s.publishedDate,
      source: s.primarySource,
      summary: s.summary,
      imageUrl: articles[s.imageIndex]?.imageUrl,
      sources: Array.isArray(s.allSources) ? s.allSources : [{ url: s.primaryUrl, source: s.primarySource }],
    }));
  } catch {
    // Fallback: return raw articles as-is
    return articles.map((a) => ({
      title: a.title,
      url: a.url,
      publishedDate: a.publishedDate,
      source: a.source,
      summary: a.text.slice(0, 220),
      imageUrl: a.imageUrl,
      sources: [{ url: a.url, source: a.source }],
    }));
  }
}

export async function searchNewsExa(query: string, numResults = 14): Promise<ExaNewsArticle[]> {
  // Return cached result if still fresh
  const cached = getCached(query);
  if (cached) return cached;

  const data = await exaPost('/search', {
    query,
    numResults,
    type: 'neural',
    category: 'news',
    useAutoprompt: true,
    contents: { text: { maxCharacters: 1200 } },
  }) as { results?: Array<Record<string, unknown>> };

  const results = data.results ?? [];

  const raw: RawArticle[] = results.map((r) => {
    let source = String(r.author ?? '');
    if (!source) {
      try { source = new URL(String(r.url ?? '')).hostname.replace('www.', ''); } catch { source = 'Unknown'; }
    }
    return {
      title: String(r.title ?? ''),
      url: String(r.url ?? ''),
      publishedDate: String(r.publishedDate ?? ''),
      source,
      text: String(r.text ?? ''),
      imageUrl: typeof r.image === 'string' ? r.image : undefined,
    };
  }).filter((a) => a.title && a.url);

  const articles = await deduplicateAndSummarise(raw);

  // Cache for 20 minutes
  setCache(query, articles);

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
