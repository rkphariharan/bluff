import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, ImageOff, Loader2, X } from 'lucide-react';
import type { BasketItem, ComparisonResponse, PlatformOffer } from '../../types/bluff';

interface ComparisonTableProps {
  comparison: ComparisonResponse | null;
  isLoading: boolean;
  onClose?: () => void;
  // Cross-product basket comparisons
  basket?: BasketItem[];
}

// Detect column set from category/vertical
function getColumnSet(query: string, vertical: string): 'electronics' | 'grocery' | 'apparel' | 'generic' {
  const q = query.toLowerCase();
  if (/phone|laptop|tablet|watch|headphone|earbud|speaker|tv|camera|console|macbook|ipad|iphone|galaxy|pixel|oneplus/.test(q)) return 'electronics';
  if (/milk|bread|butter|rice|dal|flour|oil|sugar|salt|vegetable|fruit|snack|biscuit|chocolate|juice|water|egg|curd|paneer/.test(q)) return 'grocery';
  if (/shirt|tshirt|jeans|dress|shoes|sneaker|kurta|saree|jacket|trouser|apparel|clothing/.test(q)) return 'apparel';
  if (vertical === 'qcom') return 'grocery';
  return 'generic';
}

function ProductThumb({ src, alt }: { src?: string | null; alt: string }) {
  const [expanded, setExpanded] = useState(false);
  if (!src) return (
    <div className="w-10 h-10 rounded-lg border border-white/10 bg-black flex items-center justify-center shrink-0 text-slate-600">
      <ImageOff className="w-4 h-4" />
    </div>
  );
  return (
    <div className="relative shrink-0" onMouseEnter={() => setExpanded(true)} onMouseLeave={() => setExpanded(false)}>
      <button type="button" onClick={() => setExpanded((p) => !p)} className="w-10 h-10 rounded-lg border border-white/15 bg-white p-1 overflow-hidden flex items-center justify-center hover:scale-105 transition-transform">
        <img src={src} alt={alt} loading="lazy" className="w-full h-full object-contain" />
      </button>
      {expanded && (
        <div onClick={() => setExpanded(false)} className="fixed sm:absolute left-1/2 sm:left-0 top-1/2 sm:top-0 -translate-x-1/2 -translate-y-1/2 sm:translate-x-0 sm:-translate-y-2 z-50 w-44 h-44 rounded-xl border border-[#00FF00]/60 bg-white p-2 shadow-2xl">
          <img src={src} alt={alt} className="w-full h-full object-contain" />
        </div>
      )}
    </div>
  );
}

function OfferRow({ offer, colSet }: { offer: PlatformOffer; colSet: ReturnType<typeof getColumnSet> }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const variants = offer.availableVariants ?? [];
  const active = variants[selectedVariantIdx] ?? null;

  const displayTitle = active?.productTitle ?? offer.productTitle;
  const displayPriceInr = active ? active.priceInr : offer.priceInr;
  const displayMrpInr = active ? active.mrpInr : offer.mrpInr;
  const displayPrice = active?.priceDisplay ?? offer.priceDisplay;
  const displayUrl = active?.url ?? offer.url;
  const displayImage = active?.imageUrl ?? offer.imageUrl;
  const isOutOfStock = (active?.inStock ?? offer.inStock) === false;
  const showMrp = typeof displayMrpInr === 'number' && typeof displayPriceInr === 'number' && displayMrpInr > displayPriceInr;
  const discount = showMrp ? Math.round(((displayMrpInr! - displayPriceInr!) / displayMrpInr!) * 100) : null;

  return (
    <>
      <tr className={`${offer.isBestDeal ? 'bg-[#00FF00]/8' : 'hover:bg-white/[0.02]'} ${isOutOfStock ? 'opacity-55' : ''} cursor-pointer`}
        onClick={() => setExpanded((p) => !p)}>
        {/* Platform */}
        <td className="py-3 pr-3 align-top">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-100 text-sm whitespace-nowrap">{offer.platform}</span>
            {offer.isBestDeal && <span className="text-[10px] font-bold text-[#00FF00] bg-[#00FF00]/10 px-1.5 py-0.5 rounded">BEST</span>}
            {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-400 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{isOutOfStock ? '❌ Out of stock' : '✅ In stock'}</div>
        </td>

        {/* Product + image */}
        <td className="py-3 pr-3 align-top min-w-[180px] max-w-[240px]">
          <div className="flex items-start gap-2">
            <ProductThumb src={displayImage} alt={displayTitle} />
            <p className="text-xs text-slate-200 line-clamp-2">{displayTitle}</p>
          </div>
        </td>

        {/* Price */}
        <td className="py-3 pr-3 align-top text-right whitespace-nowrap">
          <span className={`font-semibold font-mono text-sm ${offer.isBestDeal ? 'text-[#00FF00]' : 'text-slate-100'}`}>{displayPrice}</span>
          {showMrp && <div className="text-[11px] text-slate-500 line-through">₹{displayMrpInr!.toLocaleString('en-IN')}</div>}
          {discount && <div className="text-[11px] text-emerald-400">{discount}% off</div>}
        </td>

        {/* Dynamic columns */}
        {colSet === 'electronics' && (
          <>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.rating ? `⭐ ${offer.rating}` : '—'}</td>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.eta}</td>
            <td className="py-3 pr-3 align-top text-xs text-slate-400 max-w-[140px] truncate">{offer.offerNote !== '—' ? offer.offerNote : '—'}</td>
          </>
        )}
        {colSet === 'grocery' && (
          <>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.eta}</td>
            <td className="py-3 pr-3 align-top text-xs text-slate-400">{offer.offerNote !== '—' ? offer.offerNote : '—'}</td>
          </>
        )}
        {colSet === 'apparel' && (
          <>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.rating ? `⭐ ${offer.rating}` : '—'}</td>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.eta}</td>
          </>
        )}
        {colSet === 'generic' && (
          <>
            <td className="py-3 pr-3 align-top text-xs text-slate-300 whitespace-nowrap">{offer.eta}</td>
            <td className="py-3 pr-3 align-top text-xs text-slate-400">{offer.offerNote !== '—' ? offer.offerNote : '—'}</td>
          </>
        )}

        {/* Buy */}
        <td className="py-3 align-top text-right">
          <a href={displayUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#00FF00]/45 text-xs font-medium text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors">
            Buy <ExternalLink className="w-3 h-3" />
          </a>
        </td>
      </tr>

      {/* Expanded row */}
      {expanded && (
        <tr className="bg-[#060905]">
          <td colSpan={colSet === 'electronics' ? 7 : 6} className="px-4 pb-4 pt-2 border-b border-white/10">
            <div className="text-xs text-slate-300 space-y-2">
              <p className="font-medium text-slate-100">{displayTitle}</p>
              {offer.availabilityNote && <p className="text-slate-400">{offer.availabilityNote}</p>}
              {variants.length > 1 && (
                <div>
                  <p className="text-slate-400 mb-1.5">Available colours / variants:</p>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v, idx) => (
                      <button key={`${v.label}-${idx}`} type="button" onClick={() => setSelectedVariantIdx(idx)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] transition-colors ${idx === selectedVariantIdx ? 'border-[#00FF00] bg-[#00FF00]/20 text-[#00FF00] font-semibold' : 'border-white/15 text-slate-300 hover:border-[#00FF00]/50'}`}>
                        {v.label} · {v.priceDisplay} {v.inStock === false ? '(OOS)' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {offer.offerNote && offer.offerNote !== '—' && (
                <p className="text-emerald-400">🏷 {offer.offerNote}</p>
              )}
              <a href={displayUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#00FF00] hover:underline font-medium">
                View on {offer.platform} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function TableHeaders({ colSet }: { colSet: ReturnType<typeof getColumnSet> }) {
  return (
    <thead>
      <tr className="border-b border-white/10 text-[11px] text-slate-400 uppercase tracking-wide">
        <th className="py-2.5 pr-3 font-medium text-left">Platform</th>
        <th className="py-2.5 pr-3 font-medium text-left">Product</th>
        <th className="py-2.5 pr-3 font-medium text-right">Price</th>
        {colSet === 'electronics' && <>
          <th className="py-2.5 pr-3 font-medium text-left">Rating</th>
          <th className="py-2.5 pr-3 font-medium text-left">Delivery</th>
          <th className="py-2.5 pr-3 font-medium text-left">Offers</th>
        </>}
        {colSet === 'grocery' && <>
          <th className="py-2.5 pr-3 font-medium text-left">Delivery</th>
          <th className="py-2.5 pr-3 font-medium text-left">Offers</th>
        </>}
        {colSet === 'apparel' && <>
          <th className="py-2.5 pr-3 font-medium text-left">Rating</th>
          <th className="py-2.5 pr-3 font-medium text-left">Delivery</th>
        </>}
        {colSet === 'generic' && <>
          <th className="py-2.5 pr-3 font-medium text-left">Delivery</th>
          <th className="py-2.5 pr-3 font-medium text-left">Offers</th>
        </>}
        <th className="py-2.5 font-medium text-right">Buy</th>
      </tr>
    </thead>
  );
}

export function PlatformOffersTable({ offers, query = '', vertical = 'ecom' }: { offers: PlatformOffer[]; query?: string; vertical?: string }) {
  const colSet = getColumnSet(query, vertical);
  if (offers.length === 0) return (
    <div className="py-6 text-center text-sm text-slate-400">No verified listings matched this product across platforms.</div>
  );
  return (
    <div className="overflow-x-auto mt-3">
      <table className="w-full text-left border-collapse text-sm">
        <TableHeaders colSet={colSet} />
        <tbody className="divide-y divide-white/[0.06]">
          {offers.map((offer, idx) => <OfferRow key={`${offer.platform}-${idx}`} offer={offer} colSet={colSet} />)}
        </tbody>
      </table>
    </div>
  );
}

// Cross-product spec comparison table (Table 2)
function CrossProductTable({ basket }: { basket: BasketItem[] }) {
  const loaded = basket.filter((b) => b.comparison);
  if (loaded.length < 2) return (
    <div className="py-6 text-center text-sm text-slate-400">
      {basket.some((b) => b.isLoading) ? (
        <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-[#00FF00]" /> Fetching prices...</span>
      ) : 'Add at least 2 products to compare.'}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Best price summary cards */}
      <div className={`grid gap-3 ${loaded.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {loaded.map((b) => {
          const best = b.comparison!.offers.find((o) => o.isBestDeal) ?? b.comparison!.offers[0];
          return (
            <div key={b.id} className="rounded-xl border border-[#00FF00]/30 bg-black p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#00FF00] font-semibold mb-1">Product</p>
              <p className="text-sm font-semibold text-slate-100 truncate">{b.query}</p>
              {best && (
                <>
                  <p className="text-xs text-slate-400 mt-1">Best: <span className="text-slate-200">{best.platform}</span></p>
                  <p className="text-lg font-bold text-[#00FF00] font-mono mt-0.5">{best.priceDisplay}</p>
                  <p className="text-[11px] text-slate-500">{best.eta} · {best.availabilityNote}</p>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Per-product platform tables */}
      {loaded.map((b, idx) => (
        <div key={b.id} className="rounded-xl border border-white/10 bg-black/40 p-4">
          <h3 className="text-sm font-semibold text-[#00FF00] mb-1">
            Product {idx + 1}: {b.query}
          </h3>
          <p className="text-xs text-slate-400 mb-2">{b.comparison!.summary}</p>
          <PlatformOffersTable offers={b.comparison!.offers} query={b.query} vertical={b.vertical} />
        </div>
      ))}
    </div>
  );
}

export function ComparisonTable({ comparison, isLoading, onClose, basket = [] }: ComparisonTableProps) {
  const isCrossProduct = basket.length >= 2 && basket.some((b) => b.comparison || b.isLoading);

  if (isLoading && !isCrossProduct) {
    return (
      <section id="comparison-results" className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-6 py-10 flex items-center justify-center gap-3 text-sm text-slate-200">
        <Loader2 className="w-5 h-5 text-[#00FF00] animate-spin" />
        <span>Fetching live prices across platforms...</span>
      </section>
    );
  }

  if (!comparison && !isCrossProduct) return null;

  // Cross-product mode
  if (isCrossProduct) {
    return (
      <section id="comparison-results" aria-label="Cross-product comparison" className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              Cross-Product Comparison <span className="text-[#00FF00]">({basket.length} products)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">{basket.map((b) => b.query).join(' vs ')}</p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 hover:border-[#00FF00]/50 transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="mt-5">
          <CrossProductTable basket={basket} />
        </div>
      </section>
    );
  }

  // Single product cross-platform mode
  if (!comparison) return null;

  const colSet = getColumnSet(comparison.query, comparison.vertical);
  const groups = comparison.productGroups;
  const isMultiProduct = Boolean(groups && groups.length > 1);
  const providerLabel = comparison.provider === 'quickcommerceapi'
    ? `Live API${comparison.pincode ? ` · PIN ${comparison.pincode}` : ''}`
    : `Search Grounding${comparison.pincode ? ` · PIN ${comparison.pincode}` : ''}`;

  return (
    <section id="comparison-results" aria-label="Platform price comparison" className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8">
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Results for <span className="text-[#00FF00]">{comparison.query}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">{comparison.summary}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {comparison.vertical === 'qcom' ? 'Quick Commerce' : 'E-commerce'} · {comparison.offers.length} listings · {providerLabel}
          </p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 hover:border-[#00FF00]/50 transition-colors shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isMultiProduct && groups ? (
        <div className="mt-5 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {groups.map((group, idx) => {
              const best = group.offers.find((o) => o.isBestDeal) ?? group.offers[0];
              return (
                <div key={`${group.productName}-${idx}`} className="rounded-xl border border-[#00FF00]/25 bg-black p-4">
                  <div className="text-[11px] uppercase tracking-wider text-[#00FF00] font-semibold">Product {idx + 1}</div>
                  <div className="text-sm font-semibold text-slate-100 mt-1 truncate">{group.productName}</div>
                  <div className="text-xs text-slate-400 mt-1">{best ? `Best: ${best.platform} · ${best.priceDisplay}` : 'No verified match'}</div>
                </div>
              );
            })}
          </div>
          {groups.map((group, idx) => (
            <div key={`${group.productName}-section-${idx}`} className="rounded-xl border border-white/10 bg-black/40 p-4">
              <h3 className="text-sm font-semibold text-[#00FF00] mb-1">Product {idx + 1}: {group.productName}</h3>
              <p className="text-xs text-slate-400 mb-2">{group.summary}</p>
              <PlatformOffersTable offers={group.offers} query={group.productName} vertical={comparison.vertical} />
            </div>
          ))}
        </div>
      ) : (
        <PlatformOffersTable offers={comparison.offers} query={comparison.query} vertical={comparison.vertical} />
      )}

      {comparison.sources.length > 0 && (
        <div className="mt-5 pt-4 border-t border-white/10">
          <p className="text-xs text-slate-400 mb-2">Sources:</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {comparison.sources.slice(0, 6).map((src) => (
              <a key={src.uri} href={src.uri} target="_blank" rel="noopener noreferrer"
                className="text-[#00FF00]/90 hover:text-[#a3ff1a] hover:underline truncate max-w-[260px]">
                {src.title}
              </a>
            ))}
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-slate-500">{comparison.disclaimer}</p>
    </section>
  );
}
