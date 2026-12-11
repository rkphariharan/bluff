/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Analytics } from '@vercel/analytics/react';
import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from 'react';
import { BluffChatPanel } from './components/chat/BluffChatPanel';
import { CategoryDrilldownPanel } from './components/drilldown/CategoryDrilldownPanel';
import { MultiItemQueuePanel } from './components/drilldown/MultiItemQueuePanel';
import { HealthKeeperModal } from './components/health/HealthKeeperModal';
import { TopHeader } from './components/layout/TopHeader';
import { NewsPanel } from './components/news/NewsPanel';
import { ComparisonTable } from './components/results/ComparisonTable';
import { BluffScoreModal } from './components/reviewer/BluffScoreModal';
import { SearchHeroCard } from './components/search/SearchHeroCard';
import { useBluffFlow } from './hooks/useBluffFlow';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BLUFF UI boundary caught:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-red-500/40 bg-[#0a0606] p-6 text-center">
            <h1 className="text-lg font-semibold text-red-300">Something went wrong</h1>
            <p className="text-xs text-slate-400 mt-2">{this.state.message}</p>
            <button type="button" onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-4 px-4 py-2 rounded-lg bg-[#00FF00] text-black text-xs font-semibold">
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [healthKeeperOpen, setHealthKeeperOpen] = useState(false);
  const [reviewerOpen, setReviewerOpen] = useState(false);
  const [homeResetSignal, setHomeResetSignal] = useState(0);
  const [incomingChatPrompt, setIncomingChatPrompt] = useState<{ id: number; text: string } | null>(null);
  const [newsPanelOpen, setNewsPanelOpen] = useState(false);

  const flow = useBluffFlow({
    onRedirectToChat: (promptText) => {
      setIncomingChatPrompt({ id: Date.now(), text: promptText });
    },
  });

  // Open news panel when news vertical is selected
  useEffect(() => {
    if (flow.activeVertical === 'news') {
      setNewsPanelOpen(true);
    } else {
      setNewsPanelOpen(false);
    }
  }, [flow.activeVertical]);

  return (
    <AppErrorBoundary>
      <Analytics />
      <div className="min-h-screen bg-black text-slate-100 flex flex-col">
        <TopHeader
          userName={null}
          onOpenProfile={() => {}}
          onOpenHealthKeeper={() => setHealthKeeperOpen(true)}
          onOpenReviewer={() => setReviewerOpen(true)}
          onGoHome={() => {
            flow.resetToHome();
            setHealthKeeperOpen(false);
            setReviewerOpen(false);
            setNewsPanelOpen(false);
            setHomeResetSignal((n) => n + 1);
          }}
        />

        <main className="flex-1 w-full px-4 sm:px-6 pt-5 pb-16">
          <SearchHeroCard
            searchInputRef={flow.searchInputRef}
            searchText={flow.searchText}
            onSearchTextChange={flow.setSearchText}
            searchNotice={flow.searchNotice}
            location={flow.location}
            onRequestGps={flow.detectGpsLocation}
            onApplyPincode={(p) => { void flow.setCustomPincode(p); return true; }}
            activeVertical={flow.activeVertical}
            onSelectVertical={flow.selectVertical}
            selectedCategoryLabel={flow.selectedCategory?.label}
            selectedBrand={flow.selectedBrand}
            selectedProductTypeLabel={flow.selectedProductType?.label}
            selectedModelLabel={flow.selectedModel?.label}
            selectedVariant={flow.selectedVariant}
            filledSlots={flow.filledSlots}
            onRemoveToken={flow.removeToken}
            onClearSelection={flow.resetDrilldown}
            onSubmit={(q, v) => { void flow.handleBluffSubmit(false, q, v); }}
            isBusy={flow.isAnalyzing || flow.isComparing}
          />

          {flow.errorMessage && (
            <div role="alert" className="w-full max-w-5xl mx-auto mt-4 rounded-xl border border-red-500/60 bg-red-950/30 px-4 py-3 text-sm text-red-200 break-words">
              {flow.errorMessage}
            </div>
          )}

          {/* News panel */}
          {newsPanelOpen && (
            <NewsPanel onClose={() => { setNewsPanelOpen(false); flow.resetToHome(); }} />
          )}

          {/* Drill-down tiles — hidden when news is open */}
          {!newsPanelOpen && (
            <CategoryDrilldownPanel
              activeVertical={flow.activeVertical}
              categories={flow.categoriesForVertical}
              productTypes={flow.productTypesForBrand}
              selectedCategory={flow.selectedCategory}
              selectedBrand={flow.selectedBrand}
              selectedProductType={flow.selectedProductType}
              selectedModel={flow.selectedModel}
              selectedVariant={flow.selectedVariant}
              intentResult={flow.intentResult}
              isCollapsed={flow.isDrilldownCollapsed}
              onExpand={flow.expandDrilldown}
              onSelectCategory={flow.selectCategory}
              onSelectBrandOrItem={flow.selectBrandOrItem}
              onSelectProductType={flow.selectProductType}
              onSelectModel={flow.selectModel}
              onSelectVariant={flow.selectVariant}
              onSelectSlotOption={(slot, val) => flow.selectIntentSlotOption(slot, val)}
              onSkipSlot={(slot) => flow.skipIntentSlot(slot)}
              onBack={flow.goBack}
              onReset={flow.resetDrilldown}
              onFocusSearchStrip={flow.focusSearchStrip}
              onTriggerSearchWithSelection={() => flow.handleBluffSubmit(true)}
              compareMode={flow.compareMode}
              onSetCompareMode={flow.setCompareMode}
              basket={flow.basket}
              onAddToBasket={flow.addToBasket}
              onRemoveFromBasket={flow.removeFromBasket}
              onRunCrossProductComparison={flow.runCrossProductComparison}
              onJumpToBrandLevel={flow.jumpToBrandLevel}
            />
          )}

          {/* Multi-item queue */}
          {flow.productQueue.length > 0 && (
            <MultiItemQueuePanel
              items={flow.productQueue}
              onToggleExpand={flow.toggleQueueItemExpand}
              onSelectSlotOption={flow.selectQueueItemSlot}
              onSkipItemSlots={flow.skipQueueItemSlots}
              onCompareItemNow={flow.compareQueueItemNow}
              onRemoveItem={flow.removeQueueItem}
              onClearAll={flow.clearQueue}
            />
          )}

          {/* Comparison table — cross-platform or cross-product */}
          <ComparisonTable
            comparison={flow.comparison}
            isLoading={flow.isComparing}
            onClose={() => { flow.closeComparison(); flow.clearBasket(); }}
            basket={flow.compareMode === 'cross-product' ? flow.basket : []}
          />
        </main>

        <BluffChatPanel
          userName={null}
          city={flow.location.city}
          pincode={flow.location.pincode}
          activeComparison={flow.comparison}
          resetSignal={homeResetSignal}
          incomingPrompt={incomingChatPrompt}
          onCompareSuggestedProduct={flow.compareSuggestedProduct}
          onLoadQueueItems={flow.loadQueueItems}
          requireLogin={false}
          onLoginRequired={() => {}}
        />

        <HealthKeeperModal isOpen={healthKeeperOpen} onClose={() => setHealthKeeperOpen(false)} />
        <BluffScoreModal isOpen={reviewerOpen} onClose={() => setReviewerOpen(false)} />
      </div>
    </AppErrorBoundary>
  );
}
