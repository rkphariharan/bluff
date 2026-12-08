import { CheckCircle2, ChevronDown, ChevronUp, Loader2, SkipForward, SlidersHorizontal, X } from 'lucide-react';
import { PlatformOffersTable } from '../results/ComparisonTable';
import type { IntentSlot, QueueProductCardState } from '../../types/bluff';

interface MultiItemQueuePanelProps {
  items: QueueProductCardState[];
  onToggleExpand: (itemId: string) => void;
  onSelectSlotOption: (itemId: string, slot: IntentSlot, option: string) => void;
  onSkipItemSlots: (itemId: string) => void;
  onCompareItemNow: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onClearAll: () => void;
}

export function MultiItemQueuePanel({
  items,
  onToggleExpand,
  onSelectSlotOption,
  onSkipItemSlots,
  onCompareItemNow,
  onRemoveItem,
  onClearAll,
}: MultiItemQueuePanelProps) {
  if (items.length === 0) return null;

  const readyCount = items.filter((item) => Boolean(item.comparison)).length;
  const pendingCount = items.filter((item) => !item.comparison && item.missingSlots.length > 0).length;

  return (
    <section
      id="multi-item-queue"
      aria-label="Multi-product comparison queue"
      className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-5 py-6 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Product Queue <span className="text-[#00FF00]">({items.length} items)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {readyCount > 0 ? `${readyCount} compared live` : 'Complete each item’s quick tiles'}
            {pendingCount > 0 ? ` · ${pendingCount} waiting on details to lock exact match` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="text-xs text-slate-400 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
        >
          Close all
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {items.map((item) => {
          const activeSlot = item.missingSlots[0] ?? null;
          const bestOffer =
            item.comparison?.offers.find((o) => o.isBestDeal) ?? item.comparison?.offers[0];
          const filledList = Object.entries(item.filledAttributes);

          return (
            <div
              key={item.id}
              className="rounded-xl border border-[#00FF00]/25 bg-black/70 overflow-hidden"
            >
              <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleExpand(item.id)}
                  className="flex-1 min-w-0 text-left flex items-start sm:items-center gap-3 group"
                >
                  <span className="p-1.5 rounded-lg border border-white/10 bg-black text-[#00FF00] shrink-0">
                    {item.expanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100 group-hover:text-[#00FF00] transition-colors truncate">
                        {item.composedQuery || item.normalizedProduct}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded border border-white/15 text-slate-400">
                        {item.category} · {item.vertical === 'qcom' ? 'Qcom' : 'Ecom'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                      {item.isLoading ? (
                        <span className="inline-flex items-center gap-1.5 text-[#00FF00]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Fetching live prices...
                        </span>
                      ) : item.comparison ? (
                        <span className="inline-flex items-center gap-1.5 text-[#00FF00]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {bestOffer
                            ? `Best: ${bestOffer.platform} at ${bestOffer.priceDisplay} (${item.comparison.offers.length} offers)`
                            : item.comparison.summary}
                        </span>
                      ) : activeSlot ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-300/90">
                          <SlidersHorizontal className="w-3 h-3" />
                          Needs {item.missingSlots.length} detail
                          {item.missingSlots.length > 1 ? 's' : ''}: pick {activeSlot.label}
                        </span>
                      ) : (
                        <span>Ready to compare</span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {!item.comparison && !item.isLoading && (
                    <button
                      type="button"
                      onClick={() => onCompareItemNow(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors"
                    >
                      Compare
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleExpand(item.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:border-[#00FF00]/60 transition-colors"
                  >
                    {item.expanded ? 'Minimize' : 'Expand'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.normalizedProduct}`}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/5 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {item.expanded && (
                <div className="px-4 pb-4 pt-2 border-t border-white/10">
                  {filledList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
                      <span className="text-slate-500">Locked specs:</span>
                      {filledList.map(([k, v]) => (
                        <span
                          key={k}
                          className="px-2 py-0.5 rounded border border-[#00FF00]/30 bg-[#0d1508] text-slate-200"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.error && (
                    <div className="mb-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                      {item.error}
                    </div>
                  )}

                  {activeSlot && !item.comparison && (
                    <div className="mb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <p className="text-xs sm:text-sm text-[#00FF00] font-medium">
                          {activeSlot.prompt}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSkipItemSlots(item.id)}
                          className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-[#00FF00] transition-colors"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span>Skip &amp; compare as-is</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {activeSlot.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => onSelectSlotOption(item.id, activeSlot, opt)}
                            className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-xs sm:text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {item.isLoading && (
                    <div className="py-5 flex items-center justify-center gap-2.5 text-xs text-slate-300">
                      <Loader2 className="w-4 h-4 text-[#00FF00] animate-spin" />
                      <span>Checking live offers for {item.composedQuery}...</span>
                    </div>
                  )}

                  {item.comparison && (
                    <div>
                      <p className="text-xs text-slate-400 mb-1">{item.comparison.summary}</p>
                      <PlatformOffersTable offers={item.comparison.offers} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
