"use client";

import { useEffect, useRef, useState } from "react";
import { AuthModal } from "../components/AuthModal";
import { ComparisonTable } from "../components/ComparisonTable";
import { SearchBar } from "../components/SearchBar";
import { WhyBluff } from "../components/WhyBluff";
import { useCart } from "../lib/useCart";
import { useSearch, ExtendedOffer, ItemComparison } from "../lib/useSearch";
import { AuthUser, Category, InputMode } from "../lib/types";

const VARIANT_TEMPLATES: Partial<Record<Category, { variantLabel: string; subVariantLabel: string; variants: string[]; subVariants: string[] }>> = {
  ecom: { variantLabel: "Storage", subVariantLabel: "Color", variants: ["128GB", "256GB", "512GB"], subVariants: ["Black", "Blue", "Pink"] },
  qcom: { variantLabel: "Pack", subVariantLabel: "Type", variants: ["500ml", "1L", "2L"], subVariants: ["Regular", "Premium", "Organic"] },
  food: { variantLabel: "Size", subVariantLabel: "Style", variants: ["Regular", "Medium", "Large"], subVariants: ["Classic", "Spicy", "Combo"] },
};

const DEMO_SEARCHES: { label: string; query: string; category: Category }[] = [
  { label: "📱 iPhone 15", query: "iPhone 15", category: "ecom" },
  { label: "🍕 Pizza delivery", query: "pizza", category: "food" },
  { label: "🥛 Milk & bread", query: "milk", category: "qcom" },
  { label: "🎬 Movie tickets", query: "movie tickets", category: "ticket" },
  { label: "🚕 Airport cab", query: "airport cab", category: "travel" },
];

const SEARCH_URL_PATTERNS: Record<string, string> = {
  Amazon: "https://www.amazon.in/s?k=",
  Flipkart: "https://www.flipkart.com/search?q=",
  Croma: "https://www.croma.com/search/?text=",
  Meesho: "https://www.meesho.com/search?q=",
  Myntra: "https://www.myntra.com/",
  Nykaa: "https://www.nykaa.com/search/result/?q=",
  Blinkit: "https://blinkit.com/s/?q=",
  Zepto: "https://www.zeptonow.com/search?query=",
  Instamart: "https://www.swiggy.com/instamart/search?query=",
  "BigBasket Now": "https://www.bigbasket.com/ps/?q=",
  Swiggy: "https://www.swiggy.com/search?query=",
  Zomato: "https://www.zomato.com/search?q=",
  EatSure: "https://www.eatsure.com/search?q=",
  Dunzo: "https://www.dunzo.com/search?query=",
  MakeMyTrip: "https://www.makemytrip.com/search?query=",
  Ixigo: "https://www.ixigo.com/search?query=",
  Cleartrip: "https://www.cleartrip.com/search?query=",
  Rapido: "https://www.rapido.bike/?q=",
  Ola: "https://www.olacabs.com/?q=",
  Uber: "https://www.uber.com/in/en/?q=",
  BookMyShow: "https://in.bookmyshow.com/explore/home?q=",
  "Paytm Insider": "https://insider.in/search?q=",
  District: "https://www.district.in/search?q=",
  Kyazoonga: "https://www.kyazoonga.com/search?q=",
};

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [mode, setMode] = useState<InputMode>("text");
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [selectedProviderByItem, setSelectedProviderByItem] = useState<Record<string, ExtendedOffer>>({});
  const [baseOffersByItem, setBaseOffersByItem] = useState<Record<string, ExtendedOffer[]>>({});
  const [selectedVariantByItem, setSelectedVariantByItem] = useState<Record<string, { variant: string; subVariant: string }>>({});
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [showCartDetails, setShowCartDetails] = useState(false);
  const [showAccountDetails, setShowAccountDetails] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [checkoutSummary, setCheckoutSummary] = useState<string[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const profileBtnRef = useRef<HTMLButtonElement>(null);

  function getProviderSearchUrl(offer: Pick<ExtendedOffer, "appName" | "title" | "redirectUrl">, searchText?: string) {
    const queryText = (searchText ?? offer.title ?? "").trim();
    if (!queryText) return offer.redirectUrl;
    const prefix = SEARCH_URL_PATTERNS[offer.appName];
    if (!prefix) return `${offer.redirectUrl}${offer.redirectUrl.includes("?") ? "&" : "?"}q=${encodeURIComponent(queryText)}`;
    return `${prefix}${encodeURIComponent(queryText)}`;
  }

  const { cart, total, cartByProvider, addToCart, removeFromCart, clearCart } = useCart();
  const { comparisons, loading, error, hasSearched, runSearch, reset } = useSearch();

  // Sync comparisons → base offers for variant re-compare
  useEffect(() => {
    const map: Record<string, ExtendedOffer[]> = {};
    comparisons.forEach(c => { map[c.id] = c.offers; });
    setBaseOffersByItem(map);
  }, [comparisons]);

  // Restore user from localStorage
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("bluff-user");
      if (stored) setUser(JSON.parse(stored));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (user) {
      try { window.localStorage.setItem("bluff-user", JSON.stringify(user)); } catch { /* ignore */ }
    }
  }, [user]);

  // Close profile menu on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (menuRef.current && profileBtnRef.current && !menuRef.current.contains(e.target as Node) && !profileBtnRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    if (profileMenuOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [profileMenuOpen]);

  // Demo mode: pre-fill from ?demo=... or ?q=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demoQ = params.get("q") ?? params.get("demo");
    const demoCategory = params.get("cat") as Category | null;
    if (demoQ) {
      setQuery(demoQ);
      if (demoCategory) setCategory(demoCategory);
      runSearch(demoQ, demoCategory, "text");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch() {
    if (!query.trim()) return;
    setSelectedProviderByItem({});
    setSelectedVariantByItem({});
    runSearch(query, category, mode);
  }

  function handleDemoSearch(demo: typeof DEMO_SEARCHES[0]) {
    setQuery(demo.query);
    setCategory(demo.category);
    setSelectedProviderByItem({});
    setSelectedVariantByItem({});
    runSearch(demo.query, demo.category, "text");
  }

  function handleAddToCart(offer: ExtendedOffer, comparisonId: string) {
    if (!user) { setAuthOpen(true); setAuthMode("signup"); return; }
    const providerNumber = comparisons.find(c => c.id === comparisonId)?.offers.findIndex(o => o.id === offer.id);
    addToCart(offer, providerNumber !== undefined ? providerNumber + 1 : undefined);
  }

  function handlePlaceOrder() {
    if (!user) { setAuthOpen(true); return; }
    if (!cart.length) { setCheckoutMessage("Add items to cart before checkout."); return; }
    const providers = Object.keys(cartByProvider).map(Number).sort((a, b) => a - b);
    const summary = providers.map(pn => {
      const items = cartByProvider[pn] ?? [];
      const t = items.reduce((s, i) => s + i.price, 0);
      return `${items[0]?.appName ?? `Provider ${pn}`}: ${items.length} item(s) · ₹${t.toFixed(0)}`;
    });
    providers.forEach((providerNumber) => {
      const providerItems = cartByProvider[providerNumber] ?? [];
      const representative = providerItems[0];
      if (!representative) return;
      const targetUrl = getProviderSearchUrl(representative);
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    });
    setCheckoutSummary(summary);
    setCheckoutMessage("Order placed! Opened provider tabs for fulfillment.");
  }

  function handleVoiceCapture() {
    const browserWindow = window as Window & {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
      };
    };
    const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setCheckoutMessage("Voice search is not supported in this browser.");
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spokenText = event.results[0]?.[0]?.transcript?.trim();
      if (!spokenText) return;
      setQuery(spokenText);
      setSelectedProviderByItem({});
      setSelectedVariantByItem({});
      runSearch(spokenText, category, "voice");
    };
    recognition.onerror = () => {
      setCheckoutMessage("Could not capture voice. Please try again.");
    };
    recognition.start();
  }

  function handleImageUpload(file: File | null) {
    setImageFileName(file?.name ?? null);
    if (!file) return;
    const filenameQuery = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!filenameQuery) return;
    setQuery(filenameQuery);
    setSelectedProviderByItem({});
    setSelectedVariantByItem({});
    runSearch(filenameQuery, category, "image");
  }

  function handleLogout() {
    setUser(null);
    clearCart();
    reset();
    setProfileMenuOpen(false);
    setCheckoutMessage(null);
    setCheckoutSummary([]);
    try { window.localStorage.removeItem("bluff-user"); } catch { /* ignore */ }
  }

  function handleAuthSuccess(authUser: AuthUser) {
    setUser(authUser);
    setAuthOpen(false);
    setProfileMenuOpen(false);
  }

  function applyVariantAcrossProviders(comparison: ItemComparison, variant: string, subVariant: string) {
    const base = baseOffersByItem[comparison.id];
    if (!base?.length) return;
    const key = `${variant}-${subVariant}`;
    const seed = key.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const updated = base.map((offer, i) => {
      const delta = Math.round(((seed + i * 17) % 140) * (seed % 2 === 0 ? 1 : -1));
      return { ...offer, price: Math.max(offer.price + delta, 1), title: `${offer.title.split(" ").slice(0, 3).join(" ")} ${variant} ${subVariant}` };
    });
    setSelectedVariantByItem(cur => ({ ...cur, [comparison.id]: { variant, subVariant } }));
    // Mutate the comparison offers in place via state trick — re-use existing comparisons array
    comparison.offers.splice(0, comparison.offers.length, ...updated);
    setBaseOffersByItem(cur => ({ ...cur })); // trigger re-render
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 md:px-8">
      {/* HEADER */}
      <header className="mb-8 flex items-center justify-between">
        <button onClick={() => { reset(); setQuery(""); setCategory(null); }} className="text-xl font-bold text-white tracking-tight hover:text-red-400 transition">
          BLUFF
        </button>
        <div className="relative">
          <button
            ref={profileBtnRef}
            onClick={() => user ? setProfileMenuOpen(!profileMenuOpen) : (setAuthOpen(true), setAuthMode("signup"))}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${profileMenuOpen ? "border-red-500/60 bg-red-600/10 text-red-400" : "border-red-700/70 text-red-500"}`}
            aria-label="Profile"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" /><path d="M4 20c2-4 5-6 8-6s6 2 8 6" />
            </svg>
          </button>

          {profileMenuOpen && user && (
            <div ref={menuRef} className="absolute right-0 top-10 z-50 mt-1 w-52 rounded-xl border border-zinc-800 bg-zinc-950 shadow-lg">
              <div className="divide-y divide-zinc-800">
                <button onClick={() => setShowAccountDetails(!showAccountDetails)} className="w-full px-4 py-3 text-left text-sm text-white hover:bg-zinc-900">
                  Account {showAccountDetails ? "▲" : "▼"}
                </button>
                {showAccountDetails && (
                  <div className="bg-zinc-900 p-3 space-y-2 text-xs">
                    <p className="text-zinc-400">Name: <span className="text-white">{user.name}</span></p>
                    <p className="text-zinc-400">Email: <span className="text-white">{user.email}</span></p>
                    {user.contactNumber && <p className="text-zinc-400">Contact: <span className="text-white">{user.contactNumber}</span></p>}
                  </div>
                )}
                <button onClick={() => setShowCartDetails(!showCartDetails)} className="w-full px-4 py-3 text-left text-sm text-white hover:bg-zinc-900">
                  Cart ({cart.length}) {showCartDetails ? "▲" : "▼"}
                </button>
                {showCartDetails && (
                  <div className="bg-zinc-900 p-3 space-y-3 max-h-64 overflow-y-auto">
                    {Object.keys(cartByProvider).length === 0 ? (
                      <p className="text-xs text-zinc-400">Cart is empty.</p>
                    ) : (
                      <>
                        {Object.entries(cartByProvider).sort(([a], [b]) => Number(a) - Number(b)).map(([pn, items]) => (
                          <div key={pn} className="rounded-lg border border-zinc-800 p-2">
                            <div className="mb-1 flex justify-between">
                              <p className="text-xs font-semibold text-zinc-100">{items[0]?.appName}</p>
                              <a href={items[0] ? getProviderSearchUrl(items[0]) : "#"} target="_blank" rel="noreferrer" className="text-[11px] text-red-300 hover:text-red-200">Open →</a>
                            </div>
                            {items.map(item => (
                              <div key={item.id} className="flex justify-between text-xs text-zinc-300 py-0.5">
                                <span className="truncate pr-2">{item.title}</span>
                                <div className="flex gap-2">
                                  <span>₹{item.price.toFixed(0)}</span>
                                  <button onClick={() => removeFromCart(item.id)} className="text-red-300">✕</button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                        <div className="rounded-lg border border-zinc-800 p-2">
                          <div className="flex justify-between text-sm font-semibold text-white mb-2">
                            <span>Total</span><span>₹{total.toFixed(0)}</span>
                          </div>
                          <button onClick={handlePlaceOrder} className="w-full rounded-md bg-red-700/80 px-2 py-1.5 text-xs font-medium text-white hover:bg-red-700">
                            Place Orders
                          </button>
                          {checkoutMessage && <p className="mt-1 text-xs text-zinc-300">{checkoutMessage}</p>}
                          {checkoutSummary.map(line => <p key={line} className="text-[11px] text-zinc-400 mt-0.5">{line}</p>)}
                        </div>
                      </>
                    )}
                  </div>
                )}
                <button onClick={handleLogout} className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-zinc-900">Logout</button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* HERO — shown only before first search */}
      {!hasSearched && (
        <section className="text-center pt-8 pb-6">
          <h1 className="text-5xl font-bold text-white mb-3 tracking-tight">Bluff</h1>
          <p className="text-zinc-400 text-lg mb-2">One search. Every app. Best deal.</p>
          <p className="text-zinc-600 text-sm mb-8">Compare prices across Swiggy, Amazon, BookMyShow & more — instantly.</p>
          {!user && (
            <button onClick={() => { setAuthMode("signup"); setAuthOpen(true); }} className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-red-600 mb-8">
              Sign up to save & checkout →
            </button>
          )}
          {/* Demo quick-launch */}
          <div className="flex flex-wrap justify-center gap-2 mt-2">
            {DEMO_SEARCHES.map(demo => (
              <button key={demo.label} onClick={() => handleDemoSearch(demo)}
                className="rounded-full border border-zinc-700 px-4 py-1.5 text-sm text-zinc-300 hover:border-red-500 hover:text-white transition">
                {demo.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* SEARCH BAR */}
      <SearchBar
        query={query} setQuery={setQuery}
        category={category}
        setCategory={(val) => { setCategory(val); if (val) setQuery(""); reset(); }}
        mode={mode} setMode={setMode}
        imageFileName={imageFileName}
        onImageUpload={handleImageUpload}
        onVoiceCapture={handleVoiceCapture}
        onSubmit={handleSearch}
        loading={loading}
      />

      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

      {/* RESULTS */}
      {comparisons.length > 0 && (
        <div className="mt-4 space-y-4">
          {comparisons.map((comparison, index) => {
            const selectedProvider = selectedProviderByItem[comparison.id];
            const template = VARIANT_TEMPLATES[comparison.category];
            const selectedVariant = selectedVariantByItem[comparison.id];

            return (
              <details key={comparison.id} open={index === 0} className="card p-2">
                <summary className="cursor-pointer list-none rounded-lg px-2 py-1 text-sm text-zinc-200 flex items-center justify-between">
                  <span>{comparison.item} <span className="text-zinc-500">({comparison.category})</span></span>
                  {comparison.offers[0] && (
                    <span className="text-xs text-red-400 font-medium">Best: {comparison.offers[0].appName} · ₹{comparison.offers[0].price.toFixed(0)}</span>
                  )}
                </summary>

                {/* Top pick "Why Bluff picked this" */}
                {comparison.offers[0] && (
                  <WhyBluff offer={comparison.offers[0]} />
                )}

                <div className="mt-2">
                  <ComparisonTable
                    offers={comparison.offers}
                    category={comparison.category}
                    selectedProviderId={selectedProvider?.id}
                    onSelectProvider={(offer) => setSelectedProviderByItem(cur => ({ ...cur, [comparison.id]: offer as ExtendedOffer }))}
                    onAddToCart={(offer) => handleAddToCart(offer as ExtendedOffer, comparison.id)}
                    isLoggedIn={!!user}
                  />
                </div>

                {selectedProvider && (
                  <div className="mt-3 rounded-xl border border-zinc-800 p-3 space-y-3">
                    <p className="text-xs font-semibold text-zinc-300">Selected: {selectedProvider.appName}</p>

                    {/* Variant picker */}
                    {template && (
                      <div className="space-y-2 rounded-lg border border-zinc-800 p-2">
                        <p className="text-xs text-zinc-400">Pick variant to compare all providers</p>
                        <div className="flex flex-wrap gap-2">
                          {template.variants.map(v => (
                            <button key={v} onClick={() => setSelectedVariantByItem(cur => ({ ...cur, [comparison.id]: { variant: v, subVariant: cur[comparison.id]?.subVariant ?? template.subVariants[0] } }))}
                              className={`rounded-full border px-3 py-1 text-xs ${selectedVariant?.variant === v ? "border-red-500 bg-red-600/20 text-red-100" : "border-zinc-700 text-zinc-300"}`}>{v}</button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {template.subVariants.map(sv => (
                            <button key={sv} onClick={() => setSelectedVariantByItem(cur => ({ ...cur, [comparison.id]: { variant: cur[comparison.id]?.variant ?? template.variants[0], subVariant: sv } }))}
                              className={`rounded-full border px-3 py-1 text-xs ${selectedVariant?.subVariant === sv ? "border-red-500 bg-red-600/20 text-red-100" : "border-zinc-700 text-zinc-300"}`}>{sv}</button>
                          ))}
                        </div>
                        <button onClick={() => applyVariantAcrossProviders(comparison, selectedVariant?.variant ?? template.variants[0], selectedVariant?.subVariant ?? template.subVariants[0])}
                          className="rounded-md bg-red-700 px-3 py-1 text-xs font-medium text-white hover:bg-red-600">
                          Re-compare for this variant
                        </button>
                      </div>
                    )}

                    {/* Selected offer detail */}
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 space-y-2">
                      <div className="flex justify-between gap-4">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-white">{selectedProvider.title}</p>
                          <p className="text-xs text-zinc-400 mt-1">{selectedProvider.availability}</p>
                          {selectedProvider.etaMinutes > 0 && <p className="text-xs text-zinc-400">ETA: {selectedProvider.etaMinutes} mins</p>}
                          {selectedProvider.pickupTime && <p className="text-xs text-zinc-400">Pickup: {selectedProvider.pickupTime}</p>}
                          {selectedProvider.deliveryTime && <p className="text-xs text-zinc-400">Delivery: {selectedProvider.deliveryTime}</p>}
                          <div className="mt-2 flex flex-wrap gap-1">
                            {selectedProvider.reasons.slice(0, 3).map(r => (
                              <span key={r} className="rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300">{r}</span>
                            ))}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-lg font-bold text-white">₹{selectedProvider.price.toFixed(0)}</p>
                          <p className="text-[11px] text-zinc-500 line-through">₹{selectedProvider.originalPrice.toFixed(0)}</p>
                          <p className="text-xs text-yellow-400">★ {selectedProvider.rating.toFixed(1)}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a href={getProviderSearchUrl(selectedProvider)} target="_blank" rel="noreferrer"
                          className="inline-flex w-full justify-center rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-600">
                          Open site →
                        </a>
                        <button onClick={() => handleAddToCart(selectedProvider, comparison.id)}
                          className="inline-flex w-full justify-center rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-red-500">
                          {user ? "Add to cart" : "Sign in to save"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </details>
            );
          })}
        </div>
      )}

      {hasSearched && comparisons.length === 0 && !loading && (
        <div className="card p-8 text-center text-zinc-400 mt-4">
          <p>No results found. Try a different search.</p>
        </div>
      )}

      {/* Footer nudge — only shown before search */}
      {!hasSearched && (
        <p className="text-center text-xs text-zinc-700 mt-16">No app switching. No price hopping. Just Bluff.</p>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={handleAuthSuccess} defaultMode={authMode} />
    </main>
  );
}

