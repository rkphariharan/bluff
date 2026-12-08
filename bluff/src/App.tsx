/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from 'react';
import { ProfileModal } from './components/auth/ProfileModal';
import { BluffChatPanel } from './components/chat/BluffChatPanel';
import { CategoryDrilldownPanel } from './components/drilldown/CategoryDrilldownPanel';
import { HealthKeeperModal } from './components/health/HealthKeeperModal';
import { TopHeader } from './components/layout/TopHeader';
import { LocationPromptModal } from './components/location/LocationPromptModal';
import { ComparisonTable } from './components/results/ComparisonTable';
import { ReviewerModal } from './components/reviewer/ReviewerModal';
import { SearchHeroCard } from './components/search/SearchHeroCard';
import { useBluffFlow } from './hooks/useBluffFlow';
import {
  loadUserProfileFromFirestore,
  subscribeToFirebaseAuth,
  updateUserLocationInFirestore,
} from './services/firebaseClient';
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
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-4 px-4 py-2 rounded-lg bg-[#00FF00] text-black text-xs font-semibold"
            >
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
  const [currentUser, setCurrentUser] = useState<BluffUser | null>(null);
  const [, setAuthToken] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [healthKeeperOpen, setHealthKeeperOpen] = useState(false);
  const [reviewerOpen, setReviewerOpen] = useState(false);

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationReason, setLocationReason] = useState<'landing' | 'post_login' | 'manual'>('manual');
  const [homeResetSignal, setHomeResetSignal] = useState(0);
  const [incomingChatPrompt, setIncomingChatPrompt] = useState<{ id: number; text: string } | null>(null);

  const flow = useBluffFlow({
    onRedirectToChat: (promptText) => {
      setIncomingChatPrompt({ id: Date.now(), text: promptText });
    },
  });

  useEffect(() => {
    const unsubscribe = subscribeToFirebaseAuth(async (firebaseUser) => {
      if (!firebaseUser) return;
      try {
        const loaded = await loadUserProfileFromFirestore(firebaseUser.uid);
        if (loaded) {
          setCurrentUser(loaded.user);
          if (loaded.location) {
            flow.setLocation(loaded.location);
          }
        } else {
          setCurrentUser({
            id: firebaseUser.uid,
            name: firebaseUser.displayName || 'Shopper',
            email: firebaseUser.email || '',
            mobile: '',
            provider: 'firebase',
          });
        }
      } catch {
        setCurrentUser({
          id: firebaseUser.uid,
          name: firebaseUser.displayName || 'Shopper',
          email: firebaseUser.email || '',
          mobile: '',
          provider: 'firebase',
        });
      }
    });
    return unsubscribe;
  }, []);

  // Keep Firestore profile location synchronized if signed in via Firebase
  useEffect(() => {
    if (currentUser?.provider === 'firebase' && currentUser.id) {
      void updateUserLocationInFirestore(currentUser.id, flow.location).catch(() => {
        // Ignore transient sync failures when offline
      });
    }
  }, [currentUser, flow.location]);

  return (
    <AppErrorBoundary>
      <div className="min-h-screen bg-black text-slate-100 flex flex-col">
        <TopHeader
          userName={currentUser?.name ?? null}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenHealthKeeper={() => setHealthKeeperOpen(true)}
          onOpenReviewer={() => setReviewerOpen(true)}
          onGoHome={() => {
            flow.resetToHome();
            setProfileOpen(false);
            setHealthKeeperOpen(false);
            setReviewerOpen(false);
            setLocationModalOpen(false);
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
            onSelectLocationPreset={flow.selectLocationPreset}
            onApplyPincode={flow.setCustomPincode}
            onOpenLocationModal={() => {
              setLocationReason('manual');
              setLocationModalOpen(true);
            }}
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
            onSubmit={(query, vertical) => flow.handleBluffSubmit(false, query, vertical)}
            isBusy={flow.isAnalyzing || flow.isComparing}
          />

          {flow.errorMessage && (
            <div
              role="alert"
              className="w-full max-w-5xl mx-auto mt-4 rounded-xl border border-red-500/60 bg-red-950/30 px-4 py-3 text-sm text-red-200 break-words"
            >
              {flow.errorMessage}
            </div>
          )}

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
            onSelectSlotOption={flow.selectIntentSlotOption}
            onSkipSlot={flow.skipIntentSlot}
            onBack={flow.goBack}
            onReset={flow.resetDrilldown}
            onFocusSearchStrip={flow.focusSearchStrip}
            onTriggerSearchWithSelection={() => flow.handleBluffSubmit(true)}
          />

          <ComparisonTable
            comparison={flow.comparison}
            isLoading={flow.isComparing}
            onClose={flow.closeComparison}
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
        />

        <LocationPromptModal
          isOpen={locationModalOpen}
          currentLocation={flow.location}
          isDetectingGps={flow.isDetectingGps}
          gpsError={flow.gpsError}
          reason={locationReason}
          onRequestGps={flow.detectGpsLocation}
          onSelectCity={flow.selectLocationPreset}
          onApplyPincode={flow.setCustomPincode}
          onClose={() => setLocationModalOpen(false)}
        />

        <ProfileModal
          isOpen={profileOpen}
          currentUser={currentUser}
          currentLocation={flow.location}
          onAuthSuccess={(user, token) => {
            setCurrentUser(user);
            setAuthToken(token ?? null);
            setLocationReason('post_login');
            setLocationModalOpen(true);
          }}
          onSignOut={async () => {
            setCurrentUser(null);
            setAuthToken(null);
          }}
          onRequestLocation={() => {
            setLocationReason('manual');
            setLocationModalOpen(true);
          }}
          onClose={() => setProfileOpen(false)}
        />

        <HealthKeeperModal
          isOpen={healthKeeperOpen}
          onClose={() => setHealthKeeperOpen(false)}
        />

        <ReviewerModal
          isOpen={reviewerOpen}
          onClose={() => setReviewerOpen(false)}
        />
      </div>
    </AppErrorBoundary>
  );
}
