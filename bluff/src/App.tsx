/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Analytics } from '@vercel/analytics/react';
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

// Login required modal component
function LoginRequiredModal({ 
  isOpen, 
  onClose, 
  onOpenProfile 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  onOpenProfile: () => void;
}) {
  if (!isOpen) return null;
  
  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#00FF00]/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-[#00FF00]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-[#00FF00] mb-2">Login Required</h2>
        <p className="text-sm text-slate-400 mb-6">
          Please sign up or sign in to use BLUFF and compare prices across platforms.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="flex-1 min-h-[44px] rounded-xl bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors"
          >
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

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationReason, setLocationReason] = useState<'landing' | 'post_login' | 'manual'>('manual');
  const [homeResetSignal, setHomeResetSignal] = useState(0);
  const [incomingChatPrompt, setIncomingChatPrompt] = useState<{ id: number; text: string } | null>(null);

  const flow = useBluffFlow({
    onRedirectToChat: (promptText) => {
      if (!currentUser) {
        setLoginRequiredOpen(true);
        return;
      }
      setIncomingChatPrompt({ id: Date.now(), text: promptText });
    },
  });

  // Load saved session on mount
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

  // Helper to check login before action
  const requireLogin = (action: () => void) => {
    if (!currentUser) {
      setLoginRequiredOpen(true);
      return;
    }
    action();
  };

  // Wrapped handlers that require login
  const handleOpenHealthKeeper = () => requireLogin(() => setHealthKeeperOpen(true));
  const handleOpenReviewer = () => requireLogin(() => setReviewerOpen(true));
  
  const handleBluffSubmit = (fromSelection: boolean, query?: string, vertical?: 'ecom' | 'qcom') => {
    if (!currentUser) {
      setLoginRequiredOpen(true);
      return;
    }
    flow.handleBluffSubmit(fromSelection, query, vertical);
  };

  const handleSelectCategory = (cat: typeof flow.selectedCategory) => {
    if (!currentUser) {
      setLoginRequiredOpen(true);
      return;
    }
    flow.selectCategory(cat);
  };

  const handleSelectBrandOrItem = (brand: string) => {
    if (!currentUser) {
      setLoginRequiredOpen(true);
      return;
    }
    flow.selectBrandOrItem(brand);
  };

  const handleSelectVertical = (v: 'ecom' | 'qcom') => {
    if (!currentUser) {
      setLoginRequiredOpen(true);
      return;
    }
    flow.selectVertical(v);
  };

  return (
    <AppErrorBoundary>
      <Analytics />
      <div className="min-h-screen bg-black text-slate-100 flex flex-col">
        <TopHeader
          userName={currentUser?.name ?? null}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenHealthKeeper={handleOpenHealthKeeper}
          onOpenReviewer={handleOpenReviewer}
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
            onSelectVertical={handleSelectVertical}
            selectedCategoryLabel={flow.selectedCategory?.label}
            selectedBrand={flow.selectedBrand}
            selectedProductTypeLabel={flow.selectedProductType?.label}
            selectedModelLabel={flow.selectedModel?.label}
            selectedVariant={flow.selectedVariant}
            filledSlots={flow.filledSlots}
            onRemoveToken={flow.removeToken}
            onClearSelection={flow.resetDrilldown}
            onSubmit={handleBluffSubmit}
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
            onSelectCategory={handleSelectCategory}
            onSelectBrandOrItem={handleSelectBrandOrItem}
            onSelectProductType={(pt) => requireLogin(() => flow.selectProductType(pt))}
            onSelectModel={(m) => requireLogin(() => flow.selectModel(m))}
            onSelectVariant={(v) => requireLogin(() => flow.selectVariant(v))}
            onSelectSlotOption={(slot, val) => requireLogin(() => flow.selectIntentSlotOption(slot, val))}
            onSkipSlot={(slot) => requireLogin(() => flow.skipIntentSlot(slot))}
            onBack={flow.goBack}
            onReset={flow.resetDrilldown}
            onFocusSearchStrip={flow.focusSearchStrip}
            onTriggerSearchWithSelection={() => handleBluffSubmit(true)}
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
          requireLogin={!currentUser}
          onLoginRequired={() => setLoginRequiredOpen(true)}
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
            // Save to localStorage for persistence
            if (token) {
              localStorage.setItem('bluff_token', token);
              localStorage.setItem('bluff_user', JSON.stringify(user));
            }
            setLocationReason('post_login');
            setLocationModalOpen(true);
          }}
          onSignOut={async () => {
            setCurrentUser(null);
            setAuthToken(null);
            localStorage.removeItem('bluff_token');
            localStorage.removeItem('bluff_user');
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

        <LoginRequiredModal
          isOpen={loginRequiredOpen}
          onClose={() => setLoginRequiredOpen(false)}
          onOpenProfile={() => setProfileOpen(true)}
        />
      </div>
    </AppErrorBoundary>
  );
}
