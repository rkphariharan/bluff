import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { searchNewsApi } from '../../services/api';
import type { NewsArticle } from '../../types/bluff';

type Region = 'india' | 'global';
type NewsCategory = 'all' | 'tech' | 'politics' | 'business' | 'sports' | 'entertainment' | 'science';

const CATEGORIES: { id: NewsCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tech', label: 'Tech' },
  { id: 'politics', label: 'Politics' },
  { id: 'business', label: 'Business' },
  { id: 'sports', label: 'Sports' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'science', label: 'Science' },
];

const AUTO_REFRESH_MS = 20 * 60 * 1000; // 20 minutes

function buildQuery(region: Region, category: NewsCategory): string {
  const regionPart = region === 'india' ? 'India' : 'world';
  const catMap: Record<NewsCategory, string> = {
    all: 'top stories',
    tech: 'technology',
    politics: 'politics government',
    business: 'business economy',
    sports: 'sports',
    entertainment: 'entertainment Bollywood',
    science: 'science health',
  };
  return `${catMap[category]} news ${regionPart}`;
}

function formatDate(raw: string): string {
  if (!raw) return '';
  try {
    return new Date(raw).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return raw.slice(0, 10);
  }
}

function NewsCard({ article }: { article: NewsArticle }) {
  const [expanded, setExpanded] = useState(false);
  const sources = article.sources ?? [{ url: article.url, source: article.source }];

  return (
    <div className={`rounded-xl border transition-colors ${expanded ? 'border-[#00FF00]/50 bg-[#060905]' : 'border-white/10 bg-black hover:border-[#00FF00]/30'}`}>
      {/* Card header — always visible */}
      <button type="button" onClick={() => setExpanded((p) => !p)}
        className="w-full text-left px-4 py-3.5 flex items-start gap-3">
        {article.imageUrl && (
          <img src={article.imageUrl} alt={article.title}
            className="w-16 h-16 rounded-lg object-cover shrink-0 border border-white/10" loading="lazy" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-100 line-clamp-2 leading-snug">{article.title}</p>
          <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{article.summary}</p>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-500">
            <span className="text-[#00FF00]/80 font-medium">{sources.length} source{sources.length > 1 ? 's' : ''}</span>
            <span>·</span>
            <span>{formatDate(article.publishedDate)}</span>
          </div>
        </div>
        <span className="shrink-0 text-slate-500 mt-0.5">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {/* Expanded — full image + summary + all sources */}
      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3">
          {article.imageUrl && (
            <img src={article.imageUrl} alt={article.title}
              className="w-full max-h-48 rounded-lg object-cover border border-white/10" loading="lazy" />
          )}
          <p className="text-sm text-slate-200 leading-relaxed">{article.summary}</p>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500 mb-2">
              Covered by {sources.length} outlet{sources.length > 1 ? 's' : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              {sources.map((s, i) => (
                <a key={`${s.url}-${i}`} href={s.url} target="_blank" rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00FF00]/35 text-xs font-medium text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors">
                  {s.source} <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface NewsPanelProps {
  onClose: () => void;
}

const PAGE_SIZE = 5;

export function NewsPanel({ onClose }: NewsPanelProps) {
  const [region, setRegion] = useState<Region>('india');
  const [category, setCategory] = useState<NewsCategory>('all');
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [page, setPage] = useState(1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clientCache = useRef<Map<string, NewsArticle[]>>(new Map());

  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  const pagedArticles = articles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const fetchNews = useCallback(async (r: Region, c: NewsCategory, forceRefresh = false) => {
    const q = buildQuery(r, c);
    if (!forceRefresh && clientCache.current.has(q)) {
      setArticles(clientCache.current.get(q)!);
      setPage(1);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await searchNewsApi(q) as NewsArticle[];
      const result = Array.isArray(data) ? data : [];
      clientCache.current.set(q, result);
      setArticles(result);
      setPage(1);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch news.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void fetchNews(region, category); }, [region, category, fetchNews]);

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => { void fetchNews(region, category, true); }, AUTO_REFRESH_MS);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [region, category, fetchNews]);

  // Reset page when filter changes
  useEffect(() => { setPage(1); }, [region, category]);

  return (
    <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            News <span className="text-[#00FF00]">· {region === 'india' ? '🇮🇳 India' : '🌍 Global'}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Summarised · tap to expand · click any source to read original
            {lastUpdated && (
              <span className="ml-2 text-slate-600">· updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => fetchNews(region, category, true)} disabled={isLoading}
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-[#00FF00] hover:border-[#00FF00]/50 transition-colors disabled:opacity-40"
            title="Refresh news">
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button type="button" onClick={onClose}
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 hover:border-[#00FF00]/50 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mt-4 mb-5">
        <div className="flex items-center rounded-lg border border-white/15 overflow-hidden text-xs shrink-0">
          <button type="button" onClick={() => setRegion('india')}
            className={`px-3 py-1.5 font-medium transition-colors ${region === 'india' ? 'bg-[#00FF00] text-black' : 'text-slate-400 hover:text-slate-200'}`}>
            🇮🇳 India
          </button>
          <button type="button" onClick={() => setRegion('global')}
            className={`px-3 py-1.5 font-medium transition-colors ${region === 'global' ? 'bg-[#00FF00] text-black' : 'text-slate-400 hover:text-slate-200'}`}>
            🌍 Global
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
                category === cat.id
                  ? 'border-[#00FF00] bg-[#00FF00] text-black'
                  : 'border-white/15 text-slate-400 hover:border-[#00FF00]/50 hover:text-slate-200'
              }`}>
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="py-12 flex items-center justify-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 text-[#00FF00] animate-spin" />
          <span>Fetching and summarising latest news...</span>
        </div>
      )}
      {error && !isLoading && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">{error}</div>
      )}
      {!isLoading && !error && articles.length === 0 && (
        <div className="py-10 text-center text-sm text-slate-400">No news found. Try a different filter.</div>
      )}
      {!isLoading && articles.length > 0 && (
        <>
          <div className="space-y-3">
            {pagedArticles.map((article, idx) => (
              <NewsCard key={`${article.url}-${idx}`} article={article} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-5">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                className="p-2 rounded-lg border border-white/15 text-slate-400 hover:border-[#00FF00]/50 hover:text-[#00FF00] disabled:opacity-30 transition-colors">
                ←
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button key={p} type="button" onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                    p === page ? 'bg-[#00FF00] text-black' : 'border border-white/15 text-slate-400 hover:border-[#00FF00]/50 hover:text-[#00FF00]'
                  }`}>
                  {p}
                </button>
              ))}
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="p-2 rounded-lg border border-white/15 text-slate-400 hover:border-[#00FF00]/50 hover:text-[#00FF00] disabled:opacity-30 transition-colors">
                →
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
