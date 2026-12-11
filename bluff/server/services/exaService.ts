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

// ── Persistent cache with incremental fetch support ─────────────────────────
interface CacheEntry {
  data: ExaNewsArticle[];
  expiresAt: number;
  lastFetchedAt: number; // timestamp of last successful fetch
}
const newsCache = new Map<string, CacheEntry>();

function getCached(key: string): ExaNewsArticle[] | null {
  const entry = newsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { newsCache.delete(key); return null; }
  return entry.data;
}

function getLastFetchedAt(key: string): number {
  return newsCache.get(key)?.lastFetchedAt ?? 0;
}

function setCache(key: string, data: ExaNewsArticle[]): void {
  newsCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS, lastFetchedAt: Date.now() });
}

function mergeAndDedup(existing: ExaNewsArticle[], incoming: ExaNewsArticle[]): ExaNewsArticle[] {
  const seen = new Set(existing.map((a) => a.url));
  const newOnes = incoming.filter((a) => !seen.has(a.url));
  const merged = [...newOnes, ...existing];
  // Re-sort latest first
  merged.sort((a, b) => {
    const da = a.publishedDate ? new Date(a.publishedDate).getTime() : 0;
    const db = b.publishedDate ? new Date(b.publishedDate).getTime() : 0;
    return db - da;
  });
  return merged.slice(0, 30); // keep max 30 stories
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
      systemInstruction: `You are a news editor. You get a list of news articles from various sources.

Your job:
1. Group articles ONLY if they are literally about the exact same specific event or announcement (e.g. 3 outlets all reporting "Modi signs trade deal with EU on Dec 11").
2. DO NOT group articles just because they are from the same country or same topic area. "India politics" and "India economy" are different stories.
3. For each unique story, write ONE summary covering the key facts.
4. Pick the best article as the primary source.
5. List ALL outlets that covered this exact story in allSources.

Rules for the summary:
- Plain simple English, like telling a friend.
- No AI phrases like "delve", "leverage", "multifaceted".
- EXACTLY 2 sentences.
- Only facts from the articles. Nothing extra.

IMPORTANT: Return as many distinct stories as possible. If 14 articles cover 14 different topics, return 14 stories. Only merge if they are truly the same event.

Return ONLY valid JSON:
{
  "stories": [
    {
      "title": "clear simple headline",
      "summary": "First sentence. Second sentence.",
      "primaryUrl": "url",
      "primarySource": "source name",
      "publishedDate": "ISO date",
      "imageIndex": 0,
      "allSources": [{"url": "url", "source": "name"}]
    }
  ]
}`,
      userContent: `Articles:\n${JSON.stringify(payload, null, 2)}`,
      maxTokens: 4500,
    });

    const sorted = (result.stories ?? []).map((s) => ({
      title: s.title,
      url: s.primaryUrl,
      publishedDate: s.publishedDate,
      source: s.primarySource,
      summary: s.summary,
      imageUrl: articles[s.imageIndex]?.imageUrl,
      sources: Array.isArray(s.allSources) ? s.allSources : [{ url: s.primaryUrl, source: s.primarySource }],
    })).sort((a, b) => {
      const da = a.publishedDate ? new Date(a.publishedDate).getTime() : 0;
      const db = b.publishedDate ? new Date(b.publishedDate).getTime() : 0;
      return db - da;
    });

    // Deduplicate images — clear repeated image URLs so each card shows a unique image
    const usedImages = new Set<string>();
    return sorted.map((story) => {
      if (story.imageUrl && usedImages.has(story.imageUrl)) {
        return { ...story, imageUrl: undefined };
      }
      if (story.imageUrl) usedImages.add(story.imageUrl);
      return story;
    });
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

export async function searchNewsExa(query: string, numResults = 20): Promise<ExaNewsArticle[]> {
  // Return cached result if still fresh (within 20 min)
  const cached = getCached(query);
  if (cached) return cached;

  // If we have stale cache, do incremental fetch — only get articles since last fetch
  const lastFetch = getLastFetchedAt(query);
  const existingArticles = newsCache.get(query)?.data ?? [];

  const isIndia = /\bindia\b/i.test(query);
  const isGlobal = /\bworld\b|\bglobal\b/i.test(query);
  const topicMatch = query.match(/^(\w+(?:\s+\w+)?)\s+news/i);
  const topic = topicMatch ? topicMatch[1].trim() : query.replace(/\b(india|world|global|today|latest|trending|news)\b/gi, '').trim() || 'current events';

  let searchQuery: string;
  const excludeDomains: string[] = [];

  if (isIndia) {
    searchQuery = `${topic} India 2026`;
    excludeDomains.push('indianexpress.com', 'thehindu.com', 'hindustantimes.com', 'timesofindia.com');
  } else if (isGlobal) {
    searchQuery = `${topic} world 2026`;
  } else {
    searchQuery = query;
  }

  const searchBody: Record<string, unknown> = {
    query: searchQuery,
    numResults,
    type: 'neural',
    category: 'news',
    startPublishedDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    contents: { text: { maxCharacters: 800 } },
  };
  if (excludeDomains.length > 0) searchBody.excludeDomains = excludeDomains;

  const data = await exaPost('/search', searchBody) as { results?: Array<Record<string, unknown>> };
  let results = data.results ?? [];

  // If < 6 results with 24h window, widen to 48h
  if (results.length < 6) {
    const body48: Record<string, unknown> = {
      query: searchQuery,
      numResults,
      type: 'neural',
      category: 'news',
      startPublishedDate: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      contents: { text: { maxCharacters: 800 } },
    };
    if (excludeDomains.length > 0) body48.excludeDomains = excludeDomains;
    const r2 = await exaPost('/search', body48) as { results?: Array<Record<string, unknown>> };
    results = r2.results ?? results;
  }

  // If India and still < 6, retry without domain exclusion
  if (isIndia && results.length < 6) {
    const r3 = await exaPost('/search', {
      query: searchQuery,
      numResults,
      type: 'neural',
      category: 'news',
      startPublishedDate: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      contents: { text: { maxCharacters: 800 } },
    }) as { results?: Array<Record<string, unknown>> };
    results = r3.results ?? results;
  }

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

  const freshArticles = await deduplicateAndSummarise(raw);

  // Merge new articles with existing cached ones (incremental update)
  const merged = existingArticles.length > 0
    ? mergeAndDedup(existingArticles, freshArticles)
    : freshArticles;

  setCache(query, merged);
  return merged;
}

export async function getProductDetailsExa(productName: string, numResults = 5): Promise<ExaProductDetail[]> {
  const data = await exaPost('/search', {
    query: `${productName} review specs features India`,
    numResults,
    type: 'neural',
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
