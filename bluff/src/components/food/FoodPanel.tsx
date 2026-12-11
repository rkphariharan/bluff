import { useState } from 'react';
import { ArrowLeft, ExternalLink, Loader2, Star, X } from 'lucide-react';
import { foodCompareApi } from '../../services/api';

type FoodStep = 'diet' | 'cuisine' | 'results';
type DietPref = 'veg' | 'nonveg' | 'both';

interface Restaurant {
  id: string; name: string; cuisine: string; rating: string | null;
  deliveryTime: string; deliveryFee: string; minOrder: string;
  imageUrl?: string; url: string; provider: 'swiggy' | 'zomato';
  isOpen: boolean; discount?: string;
}
interface FoodResult { provider: 'swiggy' | 'zomato'; restaurants: Restaurant[]; error?: string; }

const CUISINES = [
  { id: 'biryani', label: 'Biryani', emoji: '🍛' },
  { id: 'pizza', label: 'Pizza', emoji: '🍕' },
  { id: 'burger', label: 'Burger', emoji: '🍔' },
  { id: 'chinese', label: 'Chinese', emoji: '🥡' },
  { id: 'south-indian', label: 'South Indian', emoji: '🥘' },
  { id: 'north-indian', label: 'North Indian', emoji: '🍲' },
  { id: 'rolls-wraps', label: 'Rolls & Wraps', emoji: '🌯' },
  { id: 'desserts', label: 'Desserts', emoji: '🍰' },
  { id: 'healthy', label: 'Healthy', emoji: '🥗' },
  { id: 'fast-food', label: 'Fast Food', emoji: '🍟' },
  { id: 'thali', label: 'Thali', emoji: '🍽️' },
  { id: 'seafood', label: 'Seafood', emoji: '🦐' },
];
const VEG_CUISINES = ['south-indian', 'north-indian', 'healthy', 'thali', 'desserts'];

interface FoodPanelProps {
  authToken: string;
  userMobile: string;
  lat: number;
  lon: number;
  onClose: () => void;
}

export function FoodPanel({ authToken, lat, lon, onClose }: FoodPanelProps) {
  const [step, setStep] = useState<FoodStep>('diet');
  const [diet, setDiet] = useState<DietPref | null>(null);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [results, setResults] = useState<{ swiggy: FoodResult; zomato: FoodResult } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const selectCuisine = async (c: string) => {
    setCuisine(c); setStep('results'); setIsSearching(true); setSearchError(null);
    const query = diet === 'veg' ? `veg ${c}` : diet === 'nonveg' ? `non veg ${c}` : c;
    try {
      const r = await foodCompareApi(authToken, query, lat, lon) as { swiggy: FoodResult; zomato: FoodResult };
      setResults(r);
    } catch (err) { setSearchError(err instanceof Error ? err.message : 'Search failed.'); }
    finally { setIsSearching(false); }
  };

  const availableCuisines = diet === 'veg' ? CUISINES.filter((c) => VEG_CUISINES.includes(c.id)) : CUISINES;

  const mergedRestaurants = (() => {
    if (!results) return [];
    const all = [...(results.swiggy.restaurants ?? []), ...(results.zomato.restaurants ?? [])];
    const grouped = new Map<string, Restaurant[]>();
    for (const r of all) {
      const key = r.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15);
      const existing = grouped.get(key) ?? [];
      existing.push(r);
      grouped.set(key, existing);
    }
    return Array.from(grouped.values()).sort((a, b) => {
      const aOpen = a.some((r) => r.isOpen); const bOpen = b.some((r) => r.isOpen);
      if (aOpen && !bOpen) return -1; if (!aOpen && bOpen) return 1;
      return Math.max(...b.map((r) => parseFloat(r.rating ?? '0'))) - Math.max(...a.map((r) => parseFloat(r.rating ?? '0')));
    });
  })();

  return (
    <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          {(step === 'cuisine' || step === 'results') && (
            <button type="button" onClick={() => {
              if (step === 'results') { setStep('cuisine'); setResults(null); setCuisine(null); }
              else setStep('diet');
            }} className="p-1.5 text-slate-400 hover:text-[#00FF00]">
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              Food <span className="text-[#00FF00]">· Swiggy + Zomato</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {step === 'diet' && 'What are you in the mood for?'}
              {step === 'cuisine' && `${diet === 'veg' ? '🥦 Veg' : diet === 'nonveg' ? '🍗 Non-Veg' : '🍽️ All'} · Pick a cuisine`}
              {step === 'results' && cuisine && `${CUISINES.find((c) => c.id === cuisine)?.label ?? cuisine}`}
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose}
          className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 transition-colors shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {step === 'diet' && (
        <div className="mt-5">
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'veg' as DietPref, label: 'Veg', emoji: '🥦', desc: 'Pure vegetarian' },
              { id: 'nonveg' as DietPref, label: 'Non-Veg', emoji: '🍗', desc: 'Includes meat & seafood' },
              { id: 'both' as DietPref, label: 'Both', emoji: '🍽️', desc: 'Show everything' },
            ].map((d) => (
              <button key={d.id} type="button" onClick={() => { setDiet(d.id); setStep('cuisine'); }}
                className="rounded-xl border border-[#00FF00]/25 bg-black p-4 text-center hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors">
                <div className="text-3xl mb-2">{d.emoji}</div>
                <p className="text-sm font-semibold text-slate-100">{d.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{d.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'cuisine' && (
        <div className="mt-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {availableCuisines.map((c) => (
              <button key={c.id} type="button" onClick={() => void selectCuisine(c.id)}
                className="rounded-xl border border-[#00FF00]/25 bg-black p-4 text-center hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors">
                <div className="text-2xl mb-1.5">{c.emoji}</div>
                <p className="text-sm font-medium text-slate-100">{c.label}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'results' && (
        <div className="mt-4">
          {isSearching && (
            <div className="py-12 flex items-center justify-center gap-3 text-sm text-slate-300">
              <Loader2 className="w-5 h-5 text-[#00FF00] animate-spin" />
              <span>Fetching from Swiggy and Zomato...</span>
            </div>
          )}
          {searchError && !isSearching && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">{searchError}</div>
          )}
          {!isSearching && mergedRestaurants.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">{mergedRestaurants.length} restaurants · Swiggy + Zomato</p>
              {mergedRestaurants.map((group, gIdx) => {
                const primary = group[0];
                const hasMultiple = group.length > 1;
                return (
                  <div key={`group-${gIdx}`} className={`rounded-xl border ${primary.isOpen ? 'border-white/10' : 'border-white/5 opacity-60'} bg-black overflow-hidden`}>
                    <div className="p-4 flex items-start gap-3">
                      {primary.imageUrl && <img src={primary.imageUrl} alt={primary.name} className="w-16 h-16 rounded-lg object-cover shrink-0 border border-white/10" loading="lazy" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-100">{primary.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{primary.cuisine}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-400">
                          {primary.rating && <span className="inline-flex items-center gap-1"><Star className="w-3 h-3 text-yellow-400 fill-current" />{primary.rating}</span>}
                          {!primary.isOpen && <span className="text-red-400">Closed</span>}
                        </div>
                      </div>
                    </div>
                    <div className={`grid ${hasMultiple ? 'grid-cols-2' : 'grid-cols-1'} border-t border-white/10`}>
                      {group.map((r, rIdx) => (
                        <div key={`${r.provider}-${rIdx}`} className={`p-3 ${hasMultiple && rIdx === 0 ? 'border-r border-white/10' : ''}`}>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${r.provider === 'swiggy' ? 'bg-orange-500/15 text-orange-400' : 'bg-red-500/15 text-red-400'}`}>
                              {r.provider === 'swiggy' ? 'Swiggy' : 'Zomato'}
                            </span>
                            <a href={r.url} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#00FF00]/40 text-[11px] text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors">
                              Order <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <div className="text-xs text-slate-400 space-y-0.5">
                            <p>🕐 {r.deliveryTime}</p>
                            <p>🛵 {r.deliveryFee}</p>
                            {r.discount && <p className="text-[#00FF00]">🏷 {r.discount}</p>}
                            {r.minOrder && <p>Min: {r.minOrder}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {!isSearching && results && mergedRestaurants.length === 0 && !searchError && (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-400 mb-3">No restaurants found. Try another cuisine.</p>
              <button type="button" onClick={() => { setStep('cuisine'); setResults(null); }}
                className="px-4 py-2 rounded-lg border border-[#00FF00]/40 text-xs text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors">
                Try another cuisine
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
