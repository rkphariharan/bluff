/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Analytics } from '@vercel/analytics/react';
import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from 'react';
import { ProfileModal } from './components/auth/ProfileModal';
import { BluffChatPanel } from './components/chat/BluffChatPanel';
import { CategoryDrilldownPanel } from './components/drilldown/CategoryDrilldownPanel';
import { MultiItemQueuePanel } from './components/drilldown/MultiItemQueuePanel';
import { HealthKeeperModal } from './components/health/HealthKeeperModal';
import { TopHeader } from './components/layout/TopHeader';
import { NewsPanel } from './components/news/NewsPanel';
import { FoodPanel } from './components/food/FoodPanel';
import { RidePanel } from './components/ride/RidePanel';
import { ComparisonTable } from './components/results/ComparisonTable';
import { BluffScoreModal } from './components/reviewer/BluffScoreModal';
import { SearchHeroCard } from './components/search/SearchHeroCard';
import { useBluffFlow } from './hooks/useBluffFlow';
import type { BluffUser } from './types/bluff';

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

function LoginRequiredModal({ isOpen, onClose, onOpenProfile }: {
  isOpen: boolean; onClose: () => void; onOpenProfile: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#00FF00]/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-[#00FF00]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-[#00FF00] mb-2">Login Required</h2>
        <p className="text-sm text-slate-400 mb-6">Please sign up or sign in to use BLUFF.</p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-white/5 transition-colors">
            Cancel
          </button>
          <button type="button" onClick={() => { onClose(); onOpenProfile(); }}
            className="flex-1 min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors">
            Sign In / Sign Up
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<BluffUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [healthKeeperOpen, setHealthKeeperOpen] = useState(false);
  const [reviewerOpen, setReviewerOpen] = useState(false);
  const [loginRequiredOpen, setLoginRequiredOpen] = useState(false);
  const [homeResetSignal, setHomeResetSignal] = useState(0);
  const [incomingChatPrompt, setIncomingChatPrompt] = useState<{ id: number; text: string } | null>(null);
  const [newsPanelOpen, setNewsPanelOpen] = useState(false);
  const [foodPanelOpen, setFoodPanelOpen] = useState(false);
  const [ridePanelOpen, setRidePanelOpen] = useState(false);
  const [rideInitialFrom, setRideInitialFrom] = useState('');
  const [rideInitialTo, setRideInitialTo] = useState('');
  const [lastHealthEval, setLastHealthEval] = useState<null | {
    overallScorePct: number;
    pillars: { air: number; water: number; food: number; sleep: number };
    summary: string;
    suggestions: string[];
    screenBalanceNote: string;
  }>(null);
  const [bluffScoreReviews, setBluffScoreReviews] = useState<Array<{
    productName: string; rating: number; reviewText: string; userName: string;
  }>>(() => [
    { productName: 'iPhone 15 Pro', rating: 4.5, reviewText: 'Great camera and battery life. The titanium finish feels premium.', userName: 'TechEnthusiast' },
    { productName: 'Samsung Galaxy S24', rating: 4.0, reviewText: 'AI features are useful but battery could be better.', userName: 'MobileUser' },
    { productName: 'Sony WH-1000XM5', rating: 4.7, reviewText: 'Best noise cancellation in the market. Comfortable for long use.', userName: 'AudioPhile' },
    { productName: 'MacBook Air M3', rating: 4.8, reviewText: 'Incredible performance and battery life. Perfect for students.', userName: 'StudentPro' },
    { productName: 'Amul Butter', rating: 4.5, reviewText: 'Fresh and creamy. Perfect for toast and cooking.', userName: 'HomeChef' },
  ]);

  const flow = useBluffFlow({
    onRedirectToChat: (promptText) => {
      if (!currentUser) { setLoginRequiredOpen(true); return; }
      setIncomingChatPrompt({ id: Date.now(), text: promptText });
    },
  });

  useEffect(() => {
    const savedToken = localStorage.getItem('bluff_token');
    const savedUser = localStorage.getItem('bluff_user');
    if (savedToken && savedUser) {
      try {
        setAuthToken(savedToken);
        setCurrentUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('bluff_token');
        localStorage.removeItem('bluff_user');
      }
    }
  }, []);

  useEffect(() => {
    setNewsPanelOpen(flow.activeVertical === 'news');
    setFoodPanelOpen(flow.activeVertical === 'food');
    setRidePanelOpen(flow.activeVertical === 'ride');
  }, [flow.activeVertical]);

  const requireLogin = (action: () => void) => {
    if (!currentUser) { setLoginRequiredOpen(true); return; }
    action();
  };

  const handleBluffSubmit = (skipIntent: boolean, query?: string, vertical?: 'ecom' | 'qcom') => {
    if (!currentUser) { setLoginRequiredOpen(true); return; }
    void flow.handleBluffSubmit(skipIntent, query, vertical);
  };

  const handleSelectCategory = (cat: typeof flow.selectedCategory) => {
    if (!currentUser) { setLoginRequiredOpen(true); return; }
    flow.selectCategory(cat!);
  };

  const handleSelectBrandOrItem = (brand: string) => {
    if (!currentUser) { setLoginRequiredOpen(true); return; }
    flow.selectBrandOrItem(brand);
  };

  const handleSelectVertical = (v: Parameters<typeof flow.selectVertical>[0]) => {
    if (!currentUser) { setLoginRequiredOpen(true); return; }
    flow.selectVertical(v);
  };

  return (
    <AppErrorBoundary>
      <Analytics />
      <div className="min-h-screen bg-black text-slate-100 flex flex-col">
        <TopHeader
          userName={currentUser?.name ?? null}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenHealthKeeper={() => requireLogin(() => setHealthKeeperOpen(true))}
          onOpenReviewer={() => requireLogin(() => setReviewerOpen(true))}
          onGoHome={() => {
            flow.resetToHome();
            setProfileOpen(false);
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
            onSelectVertical={handleSelectVertical}
            selectedCategoryLabel={flow.selectedCategory?.label}
            selectedBrand={flow.selectedBrand}
            selectedProductTypeLabel={flow.selectedProductType?.label}
            selectedModelLabel={flow.selectedModel?.label}
            selectedVariant={flow.selectedVariant}
            filledSlots={flow.filledSlots}
            onRemoveToken={flow.removeToken}
            onClearSelection={flow.resetDrilldown}
            onSubmit={(q, v) => handleBluffSubmit(false, q, v)}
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

          {/* Food panel */}
          {foodPanelOpen && authToken && (
            <FoodPanel
              authToken={authToken}
              userMobile={currentUser?.mobile ?? ''}
              lat={flow.location.lat || 12.9716}
              lon={flow.location.lon || 77.5946}
              onClose={() => { setFoodPanelOpen(false); flow.resetToHome(); }}
            />
          )}
          {foodPanelOpen && !authToken && (
            <div className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-8 text-center">
              <p className="text-slate-300 text-sm mb-4">Please sign in to use Food comparison.</p>
              <button type="button" onClick={() => { setFoodPanelOpen(false); flow.resetToHome(); setLoginRequiredOpen(true); }}
                className="px-6 py-2.5 rounded-xl bg-[#00FF00] text-black text-sm font-semibold">Sign In</button>
            </div>
          )}

          {/* Ride panel */}
          {ridePanelOpen && authToken && (
            <RidePanel
              authToken={authToken}
              userMobile={currentUser?.mobile ?? ''}
              city={flow.location.city || 'Chennai'}
              initialFrom={rideInitialFrom}
              initialTo={rideInitialTo}
              onClose={() => { setRidePanelOpen(false); setRideInitialFrom(''); setRideInitialTo(''); flow.resetToHome(); }}
            />
          )}
          {ridePanelOpen && !authToken && (
            <div className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-8 text-center">
              <p className="text-slate-300 text-sm mb-4">Please sign in to use Ride comparison.</p>
              <button type="button" onClick={() => { setRidePanelOpen(false); flow.resetToHome(); setLoginRequiredOpen(true); }}
                className="px-6 py-2.5 rounded-xl bg-[#00FF00] text-black text-sm font-semibold">Sign In</button>
            </div>
          )}

          {/* Drill-down tiles */}
          {!newsPanelOpen && !foodPanelOpen && !ridePanelOpen && !flow.comparison && !flow.isComparing && flow.productQueue.length === 0 && (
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
              onSelectCategory={handleSelectCategory}
              onSelectBrandOrItem={handleSelectBrandOrItem}
              onSelectProductType={(pt) => requireLogin(() => flow.selectProductType(pt))}
              onSelectModel={(m) => requireLogin(() => flow.selectModel(m))}
              onSelectVariant={(v) => requireLogin(() => flow.selectVariant(v))}
              onSelectSlotOption={(slot, val) => requireLogin(() => { void flow.selectIntentSlotOption(slot, val); })}
              onSkipSlot={(slot) => requireLogin(() => { void flow.skipIntentSlot(slot); })}
              onBack={flow.goBack}
              onReset={flow.resetDrilldown}
              onFocusSearchStrip={flow.focusSearchStrip}
              onTriggerSearchWithSelection={() => handleBluffSubmit(true)}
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

          {/* Comparison table — replaces drill-down when results are ready */}
          <ComparisonTable
            comparison={flow.comparison}
            isLoading={flow.isComparing}
            onClose={() => { flow.closeComparison(); flow.clearBasket(); }}
            basket={flow.compareMode === 'cross-product' ? flow.basket : []}
          />
        </main>

        <BluffChatPanel
          userName={currentUser?.name ?? null}
          city={flow.location.city}
          pincode={flow.location.pincode}
          activeComparison={flow.comparison}
          resetSignal={homeResetSignal}
          incomingPrompt={incomingChatPrompt}
          onCompareSuggestedProduct={flow.compareSuggestedProduct}
          onLoadQueueItems={flow.loadQueueItems}
          onTriggerDrilldown={flow.triggerDrilldownFromChat}
          onTriggerFood={(query) => {
            if (!currentUser) { setLoginRequiredOpen(true); return; }
            flow.selectVertical('food');
          }}
          onTriggerRide={(from, to) => {
            if (!currentUser) { setLoginRequiredOpen(true); return; }
            setRideInitialFrom(from ?? '');
            setRideInitialTo(to ?? '');
            flow.selectVertical('ride');
          }}
          requireLogin={!currentUser}
          onLoginRequired={() => setLoginRequiredOpen(true)}
          lastHealthEval={lastHealthEval}
          recentReviews={bluffScoreReviews}
        />

        <ProfileModal
          isOpen={profileOpen}
          currentUser={currentUser}
          currentLocation={flow.location}
          onAuthSuccess={(user, token) => {
            setCurrentUser(user);
            setAuthToken(token ?? null);
            if (token) {
              localStorage.setItem('bluff_token', token);
              localStorage.setItem('bluff_user', JSON.stringify(user));
            }
            void flow.detectGpsLocation();
          }}
          onSignOut={async () => {
            setCurrentUser(null);
            setAuthToken(null);
            localStorage.removeItem('bluff_token');
            localStorage.removeItem('bluff_user');
            void authToken;
          }}
          onRequestLocation={() => {}}
          onClose={() => setProfileOpen(false)}
        />

        <HealthKeeperModal isOpen={healthKeeperOpen} onClose={() => setHealthKeeperOpen(false)} onEvalComplete={(eval_) => setLastHealthEval(eval_)} />
        <BluffScoreModal isOpen={reviewerOpen} onClose={() => setReviewerOpen(false)} onReviewsChange={setBluffScoreReviews} />

        <LoginRequiredModal
          isOpen={loginRequiredOpen}
          onClose={() => setLoginRequiredOpen(false)}
          onOpenProfile={() => setProfileOpen(true)}
        />
      </div>
    </AppErrorBoundary>
  );
}
