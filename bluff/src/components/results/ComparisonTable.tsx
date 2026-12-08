import { useState } from 'react';
import { ExternalLink, ImageOff, Loader2, X } from 'lucide-react';
import type { ComparisonResponse, PlatformOffer } from '../../types/bluff';

interface ComparisonTableProps {
  comparison: ComparisonResponse | null;
  isLoading: boolean;
  onClose?: () => void;
}

function ProductThumb({
  src,
  alt,
}: {
  src?: string | null;
  alt: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!src) {
    return (
      <div className="w-11 h-11 rounded-lg border border-white/10 bg-black flex items-center justify-center shrink-0 text-slate-600">
        <ImageOff className="w-4 h-4" />
      </div>
    );
  }

  return (
    <div
      className="relative shrink-0"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-label={`Preview photo for ${alt}`}
        className="w-11 h-11 rounded-lg border border-white/15 bg-white p-1 overflow-hidden flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF00] transition-transform duration-200 hover:scale-105"
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </button>

      {expanded && (
        <div
          onClick={() => setExpanded(false)}
          className="fixed sm:absolute left-1/2 sm:left-0 top-1/2 sm:top-0 -translate-x-1/2 -translate-y-1/2 sm:translate-x-0 sm:-translate-y-2 z-50 w-44 h-44 sm:w-40 sm:h-40 rounded-xl border border-[#00FF00]/60 bg-white p-2 shadow-2xl shadow-black/90 transition-all duration-200 scale-100 pointer-events-auto"
        >
          <img
            src={src}
            alt={alt}
            className="w-full h-full object-contain"
          />
        </div>
      )}
    </div>
  );
}

function OfferRow({
  offer,
}: {
  offer: PlatformOffer;
}) {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const variants = offer.availableVariants ?? [];
  const activeVariant = variants[selectedVariantIdx] ?? null;

  const displayTitle = activeVariant?.productTitle ?? offer.productTitle;
  const displayPriceInr = activeVariant ? activeVariant.priceInr : offer.priceInr;
  const displayMrpInr = activeVariant ? activeVariant.mrpInr : offer.mrpInr;
  const displayPrice = activeVariant?.priceDisplay ?? offer.priceDisplay;
  const displayUrl = activeVariant?.url ?? offer.url;
  const displayImage = activeVariant?.imageUrl ?? offer.imageUrl;
  const isOutOfStock = (activeVariant?.inStock ?? offer.inStock) === false;

  const showMrp =
    typeof displayMrpInr === 'number' &&
    typeof displayPriceInr === 'number' &&
    displayMrpInr > displayPriceInr;

  const variantCount = variants.length;

  return (
    <tr
      className={`${
        offer.isBestDeal ? 'bg-[#00FF00]/10' : 'hover:bg-white/[0.03]'
      } ${isOutOfStock ? 'opacity-60' : ''}`}
    >
      <td className="py-3.5 pr-4 font-semibold text-slate-100 whitespace-nowrap align-top">
        <div className="flex items-center gap-2">
          <span>{offer.platform}</span>
          {offer.isBestDeal && (
            <span className="text-xs font-medium text-[#00FF00]">Best</span>
          )}
        </div>
        <div className="text-[11px] font-normal text-slate-400 mt-0.5">
          {offer.availabilityNote}
        </div>
        {variantCount > 0 && (
          <div className="text-[11px] font-medium text-[#00FF00]/90 mt-1">
            {variantCount} {variantCount === 1 ? 'colour / option' : 'colours / options'}
          </div>
        )}
      </td>

      <td className="py-3.5 pr-4 text-slate-200 min-w-[240px] max-w-sm align-top">
        <div className="flex items-start gap-3">
          <ProductThumb src={displayImage} alt={displayTitle} />
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm text-slate-200 line-clamp-2" title={displayTitle}>
              {displayTitle}
            </p>
            {variants.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {variants.map((variant, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <button
                      key={`${variant.label}-${idx}`}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-2 py-0.5 rounded-md border text-[11px] transition-colors ${
                        active
                          ? 'border-[#00FF00] bg-[#00FF00]/20 text-[#00FF00] font-semibold'
                          : 'border-white/15 bg-black text-slate-300 hover:border-[#00FF00]/60'
                      }`}
                    >
                      {variant.label} · {variant.priceDisplay}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </td>

      <td className="py-3.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap align-top">
        <span
          className={`font-semibold ${
            offer.isBestDeal ? 'text-[#00FF00]' : 'text-slate-100'
          }`}
        >
          {displayPrice}
        </span>
        {showMrp && (
          <div className="text-xs text-slate-500 line-through">
            ₹{displayMrpInr!.toLocaleString('en-IN')}
          </div>
        )}
      </td>

      <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap align-top">
        {offer.rating ?? '—'}
      </td>

      <td className="py-3.5 pr-4 text-slate-300 whitespace-nowrap align-top text-xs sm:text-sm">
        {offer.eta}
      </td>

      <td
        className="py-3.5 pr-4 text-slate-400 text-xs max-w-[160px] truncate align-top"
        title={offer.offerNote}
      >
        {offer.offerNote}
      </td>

      <td className="py-3.5 text-right whitespace-nowrap align-top">
        <a
          href={displayUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#00FF00]/45 text-xs font-medium text-[#00FF00] hover:bg-[#00FF00] hover:text-black transition-colors"
        >
          <span>Open</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </td>
    </tr>
  );
}

export function PlatformOffersTable({ offers }: { offers: PlatformOffer[] }) {
  if (offers.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-slate-400">
        No verified non-accessory listings matched this product across platforms.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto mt-3">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-white/10 text-xs text-slate-400">
            <th className="py-3 pr-4 font-medium">Platform</th>
            <th className="py-3 pr-4 font-medium">Product &amp; Colours</th>
            <th className="py-3 pr-4 font-medium text-right">Price</th>
            <th className="py-3 pr-4 font-medium text-right">Rating</th>
            <th className="py-3 pr-4 font-medium">ETA</th>
            <th className="py-3 pr-4 font-medium">Offers</th>
            <th className="py-3 font-medium text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {offers.map((offer, idx) => (
            <OfferRow key={`${offer.platform}-${offer.productTitle}-${idx}`} offer={offer} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ComparisonTable({ comparison, isLoading, onClose }: ComparisonTableProps) {
  if (isLoading) {
    return (
      <section
        id="comparison-results"
        className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-6 py-10 flex items-center justify-center gap-3 text-sm text-slate-200"
      >
        <Loader2 className="w-5 h-5 text-[#00FF00] animate-spin" />
        <span>Verifying listings &amp; fetching live prices across platforms...</span>
      </section>
    );
  }

  if (!comparison) {
    return null;
  }

  const providerLabel =
    comparison.provider === 'quickcommerceapi'
      ? `Live API${comparison.pincode ? ` · PIN ${comparison.pincode}` : ''}`
      : `Public Search Grounding${comparison.pincode ? ` · PIN ${comparison.pincode}` : ''}`;

  const groups = comparison.productGroups;
  const isMultiProduct = Boolean(groups && groups.length > 1);

  return (
    <section
      id="comparison-results"
      aria-label="Platform price comparison results"
      className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Results for <span className="text-[#00FF00]">{comparison.query}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">{comparison.summary}</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {comparison.vertical === 'qcom' ? 'Quick Commerce' : 'E-commerce'} · {comparison.offers.length} listings · {providerLabel}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison results"
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-slate-100 hover:border-[#00FF00]/50 transition-colors shrink-0"
          >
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
                <div
                  key={`${group.productName}-${idx}`}
                  className="rounded-xl border border-[#00FF00]/25 bg-black p-4"
                >
                  <div className="text-[11px] uppercase tracking-wider text-[#00FF00] font-semibold">
                    Product {idx + 1}
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                    {group.productName}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {best
                      ? `Best: ${best.platform} · ${best.priceDisplay}`
                      : 'No verified live match'}
                  </div>
                </div>
              );
            })}
          </div>

          {groups.map((group, idx) => (
            <div
              key={`${group.productName}-section-${idx}`}
              className="rounded-xl border border-white/10 bg-black/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <h3 className="text-sm sm:text-base font-semibold text-[#00FF00]">
                  Product {idx + 1}: {group.productName}
                </h3>
                <span className="text-xs text-slate-400">{group.summary}</span>
              </div>
              <PlatformOffersTable offers={group.offers} />
            </div>
          ))}
        </div>
      ) : (
        <PlatformOffersTable offers={comparison.offers} />
      )}

      {comparison.sources.length > 0 && (
        <div className="mt-5 pt-4 border-t border-white/10">
          <p className="text-xs text-slate-400 mb-2">Grounded public sources:</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {comparison.sources.slice(0, 6).map((src) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#00FF00]/90 hover:text-[#a3ff1a] hover:underline truncate max-w-[260px]"
              >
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
