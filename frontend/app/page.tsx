"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AuthModal } from "../components/AuthModal";
import { ComparisonTable } from "../components/ComparisonTable";
import { SearchBar } from "../components/SearchBar";
import { searchBluff } from "../lib/api";
import { AuthUser, Category, InputMode, Offer } from "../lib/types";

const voicePrompts: Record<Category, string> = {
  ecom: "iPhone 15",
  qcom: "milk",
  food: "pizza",
  travel: "airport cab",
  ticket: "movie tickets"
};

const trustedByCategory: Record<Category, string[]> = {
  ecom: ["Amazon", "Flipkart"],
  qcom: ["Blinkit", "Zepto"],
  food: ["Swiggy", "Zomato"],
  travel: ["MakeMyTrip", "Ixigo"],
  ticket: ["BookMyShow", "Paytm Insider"]
};

const categoryDescriptions: Record<Category, string> = {
  ecom: "Shop electronics, fashion, home & everything",
  qcom: "Quick grocery & essentials delivery",
  food: "Order food from restaurants",
  travel: "Book local travel & rides",
  ticket: "Book event & travel tickets"
};

const variantTemplateByCategory: Partial<
  Record<
    Category,
    {
      variantLabel: string;
      subVariantLabel: string;
      variants: string[];
      subVariants: string[];
    }
  >
> = {
  ecom: {
    variantLabel: "Storage",
    subVariantLabel: "Color",
    variants: ["128GB", "256GB", "512GB"],
    subVariants: ["Black", "Blue", "Pink"]
  },
  qcom: {
    variantLabel: "Pack",
    subVariantLabel: "Type",
    variants: ["500ml", "1L", "2L"],
    subVariants: ["Regular", "Premium", "Organic"]
  },
  food: {
    variantLabel: "Size",
    subVariantLabel: "Style",
    variants: ["Regular", "Medium", "Large"],
    subVariants: ["Classic", "Spicy", "Combo"]
  }
};

type ExtendedOffer = Offer & {
  providerNumber: number;
  pickupTime?: string;
  dropTime?: string;
  transportMode?: "car" | "auto" | "bike";
  deliveryTime?: string;
};

type ItemComparison = {
  id: string;
  baseItem: string;
  item: string;
  category: Category;
  offers: ExtendedOffer[];
};

type PendingSelection = {
  id: string;
  index: number;
  baseItem: string;
  category: Category;
  selectedVariant: string | null;
  selectedSubVariant: string | null;
};

type SelectedVariant = {
  variant: string;
  subVariant: string;
};

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function toSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [mode, setMode] = useState<InputMode>("text");
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [comparisons, setComparisons] = useState<ItemComparison[]>([]);
  const [baseOffersByItem, setBaseOffersByItem] = useState<Record<string, ExtendedOffer[]>>({});
  const [selectedProviderByItem, setSelectedProviderByItem] = useState<Record<string, ExtendedOffer>>({});
  const [pendingSelections, setPendingSelections] = useState<PendingSelection[]>([]);
  const [selectedVariantByItem, setSelectedVariantByItem] = useState<Record<string, SelectedVariant>>({});
  const [error, setError] = useState<string | null>(null);
  const [selectionNote, setSelectionNote] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cart, setCart] = useState<ExtendedOffer[]>([]);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [checkoutSummary, setCheckoutSummary] = useState<string[]>([]);
  const [showAccountDetails, setShowAccountDetails] = useState(false);
  const [showCartDetails, setShowCartDetails] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const profileBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const storedUser = window.localStorage.getItem("bluff-user");
    const storedCart = window.localStorage.getItem("bluff-cart");

    if (storedUser) {
      setUser(JSON.parse(storedUser) as AuthUser);
    }

    if (storedCart) {
      setCart(JSON.parse(storedCart) as ExtendedOffer[]);
    }
  }, []);

  useEffect(() => {
    if (user) {
      window.localStorage.setItem("bluff-user", JSON.stringify(user));
    }
  }, [user]);

  useEffect(() => {
    window.localStorage.setItem("bluff-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        profileBtnRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        !profileBtnRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
        setShowAccountDetails(false);
        setShowCartDetails(false);
      }
    }

    if (profileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [profileMenuOpen]);

  const total = useMemo(() => cart.reduce((sum, item) => sum + item.price, 0), [cart]);
  const cartByProvider = useMemo(() => {
    return cart.reduce<Record<number, ExtendedOffer[]>>((groups, item) => {
      if (!groups[item.providerNumber]) {
        groups[item.providerNumber] = [];
      }
      groups[item.providerNumber].push(item);
      return groups;
    }, {});
  }, [cart]);

  function handleImageUpload(file: File | null) {
    setImageFileName(file ? file.name : null);
  }

  function handleVoiceCapture() {
    alert("Voice capture not implemented in demo");
  }

  function handleAddToCart(offer: Offer) {
    setCart((prev) => [...prev, offer as ExtendedOffer]);
  }

  function handleRemoveFromCart(id: string) {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }

  function detectCategoryFromQuery(item: string): Category {
    const text = item.toLowerCase();
    if (/(ticket|concert|match|movie|event|show)/.test(text)) {
      return "ticket";
    }
    if (/(flight|hotel|trip|travel|train|bus|cab|taxi|auto|bike)/.test(text)) {
      return "travel";
    }
    if (/(pizza|biryani|food|restaurant|meal|burger|dinner)/.test(text)) {
      return "food";
    }
    if (/(milk|bread|grocery|daily|quick|10 min|eggs|vegetables|veggies)/.test(text)) {
      return "qcom";
    }
    return "ecom";
  }

  function splitQueryItems(value: string): string[] {
    return value
      .split(/,|\+|\band\b|\//gi)
      .map((item) => item.trim())
      .filter((item) => item.length > 1);
  }

  function isFullySpecified(item: string, itemCategory: Category): boolean {
    const text = item.toLowerCase();
    if (itemCategory === "ecom") {
      return /(gb|tb|black|blue|pink|green|white|silver|pro|max|ultra)/.test(text);
    }
    if (itemCategory === "qcom") {
      return /(ml|l\b|litre|kg|g\b|gm|pack|dozen|regular|premium|organic)/.test(text);
    }
    if (itemCategory === "food") {
      return /(small|medium|large|regular|combo|classic|spicy|veg|non veg)/.test(text);
    }
    return true;
  }

  function getVariantTemplate(itemCategory: Category) {
    return variantTemplateByCategory[itemCategory] ?? null;
  }

  function generateOfferExtensions(offer: Offer, itemCategory: Category): Partial<ExtendedOffer> {
    if (itemCategory === "travel") {
      return {
        pickupTime: `in ${4 + (hashString(offer.id) % 8)} mins`,
        dropTime: `${20 + (hashString(offer.appName) % 20)} mins`,
        transportMode: ["car", "auto", "bike"][hashString(offer.id + offer.appName) % 3] as "car" | "auto" | "bike"
      };
    }
    if (itemCategory === "food") {
      return {
        deliveryTime: `${18 + (hashString(offer.id) % 25)} mins`
      };
    }
    if (itemCategory === "ticket") {
      return {
        transportMode: ["car", "auto", "bike"][hashString(offer.id + "ticket") % 3] as "car" | "auto" | "bike"
      };
    }
    return {};
  }

  async function searchOneItem(rawItem: string, itemCategory: Category, index: number, itemId?: string, baseItem?: string) {
    const response = await searchBluff({
      query: rawItem,
      category: itemCategory,
      mode,
      userContext: {
        prefersFastDelivery: true,
        priceSensitive: true,
        trustedBrands: trustedByCategory[itemCategory]
      }
    });

    const resolvedId = itemId ?? `${toSlug(rawItem)}-${index}`;
    const offers = response.offers.map((offer, offerIndex) => {
      const mapped: ExtendedOffer = {
        ...offer,
        ...generateOfferExtensions(offer, itemCategory),
        id: `${resolvedId}-${offer.id}`,
        title: rawItem,
        providerNumber: offerIndex + 1
      };
      return mapped;
    });

    const comparison: ItemComparison = {
      id: resolvedId,
      baseItem: baseItem ?? rawItem,
      item: rawItem,
      category: itemCategory,
      offers
    };

    return comparison;
  }

  function setPendingVariantValue(id: string, key: "selectedVariant" | "selectedSubVariant", value: string) {
    setPendingSelections((current) =>
      current.map((item) => {
        if (item.id !== id) {
          return item;
        }
        return { ...item, [key]: value };
      })
    );
  }

  async function completePendingSelection(id: string) {
    const pending = pendingSelections.find((item) => item.id === id);
    if (!pending) {
      return;
    }
    if (!pending.selectedVariant || !pending.selectedSubVariant) {
      setSelectionNote("Choose both variant and sub-variant to continue.");
      return;
    }

    setLoading(true);
    setError(null);
    setSelectionNote(null);

    const resolvedQuery = `${pending.baseItem} ${pending.selectedVariant} ${pending.selectedSubVariant}`;
    try {
      const comparison = await searchOneItem(resolvedQuery, pending.category, pending.index, pending.id, pending.baseItem);
      setComparisons((current) => {
        const remaining = current.filter((item) => item.id !== pending.id);
        return [...remaining, comparison];
      });
      setBaseOffersByItem((current) => ({
        ...current,
        [comparison.id]: comparison.offers
      }));
      setPendingSelections((current) => current.filter((item) => item.id !== pending.id));
    } catch {
      setError("Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function applyVariantAcrossProviders(comparisonId: string, variant: string, subVariant: string) {
    const baseOffers = baseOffersByItem[comparisonId];
    if (!baseOffers || !baseOffers.length) {
      return;
    }

    const variantKey = `${variant}-${subVariant}`;
    const deltaSeed = hashString(variantKey);

    const updatedOffers = baseOffers
      .filter((offer) => {
        const availabilitySeed = hashString(`${variantKey}-${offer.providerNumber}`);
        return availabilitySeed % 5 !== 0;
      })
      .map((offer) => {
        const direction = deltaSeed % 2 === 0 ? 1 : -1;
        const delta = ((deltaSeed + offer.providerNumber * 17) % 140) * direction;
        return {
          ...offer,
          price: Math.max(offer.price + delta, 1),
          title: `${offer.title.split(" ").slice(0, 3).join(" ")} ${variant} ${subVariant}`
        };
      });

    setSelectedVariantByItem((current) => ({
      ...current,
      [comparisonId]: { variant, subVariant }
    }));

    setComparisons((current) =>
      current.map((comparison) => {
        if (comparison.id !== comparisonId) {
          return comparison;
        }
        const nextItem = `${comparison.baseItem} ${variant} ${subVariant}`;
        return {
          ...comparison,
          item: nextItem,
          offers: updatedOffers
        };
      })
    );

    setSelectedProviderByItem((current) => {
      const selected = current[comparisonId];
      if (!selected) {
        return current;
      }
      const replacement = updatedOffers.find((offer) => offer.providerNumber === selected.providerNumber);
      if (!replacement) {
        const next = { ...current };
        delete next[comparisonId];
        return next;
      }
      return {
        ...current,
        [comparisonId]: replacement
      };
    });
  }

  async function handleSearch() {
    if (!user) {
      setAuthOpen(true);
      setAuthMode("signup");
      return;
    }

    if (!query.trim()) {
      return;
    }

    setLoading(true);
    setError(null);
    setSelectionNote(null);
    setCheckoutMessage(null);
    setHasSearched(true);

    try {
      const items = splitQueryItems(query);
      const effectiveItems = items.length ? items : [query.trim()];

      const pending: PendingSelection[] = [];
      const immediateTasks: Promise<ItemComparison>[] = [];

      effectiveItems.forEach((item, index) => {
        const detectedCategory = category ?? detectCategoryFromQuery(item);
        const itemId = `${toSlug(item)}-${index}`;
        const template = getVariantTemplate(detectedCategory);
        const requiresCompletion = Boolean(template) && !isFullySpecified(item, detectedCategory);

        if (requiresCompletion) {
          pending.push({
            id: itemId,
            index,
            baseItem: item,
            category: detectedCategory,
            selectedVariant: null,
            selectedSubVariant: null
          });
          return;
        }

        immediateTasks.push(searchOneItem(item, detectedCategory, index, itemId, item));
      });

      const directComparisons = await Promise.all(immediateTasks);
      setComparisons(directComparisons);
      setBaseOffersByItem(
        directComparisons.reduce<Record<string, ExtendedOffer[]>>((accumulator, comparison) => {
          accumulator[comparison.id] = comparison.offers;
          return accumulator;
        }, {})
      );
      setSelectedProviderByItem({});
      setSelectedVariantByItem({});
      setPendingSelections(pending);

      if (pending.length) {
        setSelectionNote("Choose variant and sub-variant for incomplete product names to continue.");
      }
    } catch {
      setError("Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleAuthSuccess(authUser: AuthUser) {
    setUser(authUser);
    setAuthOpen(false);
    setProfileMenuOpen(false);
    setShowAccountDetails(false);
  }

  function handleLogout() {
    setUser(null);
    setCart([]);
    setComparisons([]);
    setPendingSelections([]);
    setSelectedProviderByItem({});
    setSelectedVariantByItem({});
    setBaseOffersByItem({});
    setProfileMenuOpen(false);
    setShowAccountDetails(false);
    setShowCartDetails(false);
    setHasSearched(false);
    setQuery("");
    setCategory(null);
    window.localStorage.removeItem("bluff-user");
    window.localStorage.removeItem("bluff-cart");
  }

  function handlePlaceOrder() {
    if (!user) {
      setAuthOpen(true);
      setCheckoutMessage("Create account to place orders");
      return;
    }
    if (!cart.length) {
      setCheckoutMessage("Add items to cart before checkout.");
      setCheckoutSummary([]);
      return;
    }

    const providers = Object.keys(cartByProvider)
      .map((value) => Number(value))
      .sort((left, right) => left - right);

    const summary = providers.map((providerNumber) => {
      const items = cartByProvider[providerNumber] ?? [];
      const providerTotal = items.reduce((sum, item) => sum + item.price, 0);
      return `Provider ${providerNumber}: ${items.length} item(s) • ₹${providerTotal.toFixed(0)}`;
    });

    setCheckoutSummary(summary);
    setCheckoutMessage("Full payment captured. Provider-wise orders are prepared from this checkout.");
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 md:px-8">
      <header className="mb-8 flex justify-end">
        <div className="relative">
          <button
            ref={profileBtnRef}
            onClick={() => {
              if (!user) {
                setAuthOpen(true);
                setAuthMode("signup");
              } else {
                setProfileMenuOpen(!profileMenuOpen);
              }
            }}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
              profileMenuOpen ? "border-red-500/60 bg-red-600/10 text-red-400" : "border-red-700/70 text-red-500"
            }`}
            aria-label="Profile"
            title="Profile"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c2-4 5-6 8-6s6 2 8 6" />
            </svg>
          </button>

          {profileMenuOpen && user && (
            <div ref={menuRef} className="absolute right-0 top-10 z-50 mt-1 w-48 rounded-xl border border-zinc-800 bg-zinc-950 shadow-lg">
              <div className="divide-y divide-zinc-800">
                <button
                  onClick={() => setShowAccountDetails(!showAccountDetails)}
                  className="w-full px-4 py-3 text-left text-sm text-white hover:bg-zinc-900"
                >
                  Account {showAccountDetails ? "▲" : "▼"}
                </button>

                {showAccountDetails && (
                  <div className="bg-zinc-900 p-3 space-y-2">
                    <div className="rounded-lg border border-zinc-800 p-2">
                      <p className="text-xs text-zinc-400">Name</p>
                      <p className="text-sm text-white">{user.name}</p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 p-2">
                      <p className="text-xs text-zinc-400">Email</p>
                      <p className="text-sm text-white">{user.email}</p>
                    </div>
                    <div className="rounded-lg border border-zinc-800 p-2">
                      <p className="text-xs text-zinc-400">Contact</p>
                      <p className="text-sm text-white">{user.contactNumber || "Not added"}</p>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setShowCartDetails(!showCartDetails)}
                  className="w-full px-4 py-3 text-left text-sm text-white hover:bg-zinc-900"
                >
                  Cart ({cart.length}) {showCartDetails ? "▲" : "▼"}
                </button>

                {showCartDetails && (
                  <div className="bg-zinc-900 p-3 space-y-3 max-h-64 overflow-y-auto">
                    {Object.keys(cartByProvider).length === 0 ? (
                      <p className="text-xs text-zinc-400">Cart is empty.</p>
                    ) : (
                      Object.entries(cartByProvider)
                        .sort(([left], [right]) => Number(left) - Number(right))
                        .map(([provider, items]) => (
                        <div key={provider} className="rounded-lg border border-zinc-800 p-2">
                          <div className="mb-2 flex items-center justify-between">
                            <p className="text-xs font-semibold text-zinc-100">Provider {provider}</p>
                            <a
                              href={items[0]?.redirectUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-red-300 hover:text-red-200"
                            >
                              Open provider
                            </a>
                          </div>
                          <div className="space-y-1">
                            {items.map((item) => (
                              <div key={item.id} className="flex items-center justify-between text-xs text-zinc-300">
                                <span className="truncate pr-2">{item.title} ({item.category})</span>
                                <div className="flex items-center gap-2">
                                  <span>₹{item.price.toFixed(0)}</span>
                                  <button onClick={() => handleRemoveFromCart(item.id)} className="text-red-300 hover:text-red-200">
                                    ✕
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                    {cart.length > 0 && (
                      <div className="rounded-lg border border-zinc-800 p-2">
                        <p className="text-xs text-zinc-400">Total</p>
                        <p className="text-sm font-semibold text-white">₹{total.toFixed(0)}</p>
                        <button
                          onClick={handlePlaceOrder}
                          className="mt-2 w-full rounded-md bg-red-700/80 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Pay full amount & place provider orders
                        </button>
                        {checkoutMessage && <p className="mt-1 text-xs text-zinc-300">{checkoutMessage}</p>}
                        {checkoutSummary.length > 0 && (
                          <div className="mt-2 space-y-1 rounded-md border border-zinc-800 p-2">
                            {checkoutSummary.map((line) => (
                              <p key={line} className="text-[11px] text-zinc-400">{line}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-zinc-900 hover:text-red-300"
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {!user ? (
        <section className="space-y-8">
          <div className="pt-12 text-center">
            <h1 className="mb-3 text-4xl font-bold text-white">Bluff</h1>
            <p className="mb-8 text-lg text-zinc-400">Compare prices across platforms. No hopping.</p>
            <button
              onClick={() => {
                setAuthMode("signup");
                setAuthOpen(true);
              }}
              className="rounded-lg bg-red-700 px-6 py-3 text-base font-medium text-white hover:bg-red-600"
            >
              Get started
            </button>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            {(["ecom", "qcom", "food", "travel", "ticket"] as Category[]).map((cat) => (
              <div
                key={cat}
                className="card cursor-pointer p-4 text-center transition hover:border-red-500/50"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthOpen(true);
                }}
              >
                <p className="mb-2 text-sm font-semibold capitalize text-red-400">{cat}</p>
                <p className="text-xs text-zinc-400">{categoryDescriptions[cat]}</p>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          <SearchBar
            query={query}
            setQuery={setQuery}
            category={category}
            setCategory={(value) => {
              setCategory(value);
              if (value) {
                setQuery(voicePrompts[value]);
              }
              setComparisons([]);
              setPendingSelections([]);
              setImageFileName(null);
              setSelectionNote(null);
            }}
            mode={mode}
            setMode={setMode}
            imageFileName={imageFileName}
            onImageUpload={handleImageUpload}
            onVoiceCapture={handleVoiceCapture}
            onSubmit={handleSearch}
            loading={loading}
          />

          {selectionNote && <p className="text-sm text-amber-300">{selectionNote}</p>}
          {error && <p className="text-sm text-red-300">{error}</p>}

          {pendingSelections.map((pending) => {
            const template = getVariantTemplate(pending.category);
            if (!template) {
              return null;
            }
            return (
              <div key={pending.id} className="card space-y-3 p-3">
                <p className="text-sm text-zinc-200">
                  Complete product: <span className="text-red-300">{pending.baseItem}</span>
                </p>
                <div className="space-y-2">
                  <p className="text-xs text-zinc-400">{template.variantLabel}</p>
                  <div className="flex flex-wrap gap-2">
                    {template.variants.map((variant) => (
                      <button
                        key={variant}
                        onClick={() => setPendingVariantValue(pending.id, "selectedVariant", variant)}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          pending.selectedVariant === variant
                            ? "border-red-500 bg-red-600/20 text-red-100"
                            : "border-zinc-700 text-zinc-300"
                        }`}
                      >
                        {variant}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-zinc-400">{template.subVariantLabel}</p>
                  <div className="flex flex-wrap gap-2">
                    {template.subVariants.map((subVariant) => (
                      <button
                        key={subVariant}
                        onClick={() => setPendingVariantValue(pending.id, "selectedSubVariant", subVariant)}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          pending.selectedSubVariant === subVariant
                            ? "border-red-500 bg-red-600/20 text-red-100"
                            : "border-zinc-700 text-zinc-300"
                        }`}
                      >
                        {subVariant}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => completePendingSelection(pending.id)}
                  className="rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-600"
                >
                  Compare this exact variant
                </button>
              </div>
            );
          })}

          {comparisons.map((comparison, index) => {
            const selectedProvider = selectedProviderByItem[comparison.id];
            const template = getVariantTemplate(comparison.category);
            const selectedVariant = selectedVariantByItem[comparison.id];

            return (
              <details key={comparison.id} open={index === 0} className="card p-2">
                <summary className="cursor-pointer list-none rounded-lg px-2 py-1 text-sm text-zinc-200">
                  {comparison.item} <span className="text-zinc-500">({comparison.category})</span>
                </summary>

                <div className="mt-2">
                  <ComparisonTable
                    offers={comparison.offers}
                    category={comparison.category}
                    selectedProviderId={selectedProvider?.id}
                    onSelectProvider={(offer) =>
                      setSelectedProviderByItem((current) => ({
                        ...current,
                        [comparison.id]: offer as ExtendedOffer
                      }))
                    }
                    onAddToCart={handleAddToCart}
                  />
                </div>

                {selectedProvider && (
                  <div className="mt-3 rounded-xl border border-zinc-800 p-3">
                    <p className="mb-3 text-xs font-semibold text-zinc-300">Provider {selectedProvider.providerNumber} selected</p>

                    {template && (
                      <div className="mb-3 space-y-2 rounded-lg border border-zinc-800 p-2">
                        <p className="text-xs text-zinc-400">Pick a similar variant from this provider</p>
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {template.variants.map((variant) => (
                              <button
                                key={variant}
                                onClick={() =>
                                  setSelectedVariantByItem((current) => ({
                                    ...current,
                                    [comparison.id]: {
                                      variant,
                                      subVariant: current[comparison.id]?.subVariant ?? template.subVariants[0]
                                    }
                                  }))
                                }
                                className={`rounded-full border px-3 py-1 text-xs ${
                                  selectedVariant?.variant === variant
                                    ? "border-red-500 bg-red-600/20 text-red-100"
                                    : "border-zinc-700 text-zinc-300"
                                }`}
                              >
                                {variant}
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {template.subVariants.map((subVariant) => (
                              <button
                                key={subVariant}
                                onClick={() =>
                                  setSelectedVariantByItem((current) => ({
                                    ...current,
                                    [comparison.id]: {
                                      variant: current[comparison.id]?.variant ?? template.variants[0],
                                      subVariant
                                    }
                                  }))
                                }
                                className={`rounded-full border px-3 py-1 text-xs ${
                                  selectedVariant?.subVariant === subVariant
                                    ? "border-red-500 bg-red-600/20 text-red-100"
                                    : "border-zinc-700 text-zinc-300"
                                }`}
                              >
                                {subVariant}
                              </button>
                            ))}
                          </div>
                          <button
                            onClick={() => {
                              const resolved = selectedVariantByItem[comparison.id] ?? {
                                variant: template.variants[0],
                                subVariant: template.subVariants[0]
                              };
                              applyVariantAcrossProviders(comparison.id, resolved.variant, resolved.subVariant);
                            }}
                            className="rounded-md bg-red-700 px-3 py-1 text-xs font-medium text-white hover:bg-red-600"
                          >
                            Re-compare for selected variant
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-white">{selectedProvider.title}</p>
                          <p className="mt-1 text-xs text-zinc-400">Availability: {selectedProvider.availability}</p>
                          <p className="text-xs text-zinc-400">ETA: {selectedProvider.etaMinutes} mins</p>
                          <p className="text-xs text-zinc-400">Provider type: {selectedProvider.providerType}</p>
                          {(selectedProvider as ExtendedOffer).pickupTime && (
                            <p className="mt-1 text-xs text-zinc-400">Pickup: {(selectedProvider as ExtendedOffer).pickupTime}</p>
                          )}
                          {(selectedProvider as ExtendedOffer).dropTime && (
                            <p className="text-xs text-zinc-400">Drop: {(selectedProvider as ExtendedOffer).dropTime}</p>
                          )}
                          {(selectedProvider as ExtendedOffer).deliveryTime && (
                            <p className="text-xs text-zinc-400">Delivery: {(selectedProvider as ExtendedOffer).deliveryTime}</p>
                          )}
                          {selectedProvider.reasons.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {selectedProvider.reasons.slice(0, 3).map((reason) => (
                                <span key={reason} className="rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300">
                                  {reason}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-white">₹{selectedProvider.price.toFixed(0)}</p>
                          <p className="text-[11px] text-zinc-500 line-through">₹{selectedProvider.originalPrice.toFixed(0)}</p>
                          <p className="text-xs text-yellow-400">★ {selectedProvider.rating.toFixed(1)}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={selectedProvider.redirectUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex w-full justify-center rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-600"
                        >
                          Open site
                        </a>
                        <a
                          href={`${selectedProvider.redirectUrl}${selectedProvider.redirectUrl.includes("?") ? "&" : "?"}source=app`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex w-full justify-center rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-red-500"
                        >
                          Open app
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </details>
            );
          })}

          {hasSearched && comparisons.length === 0 && pendingSelections.length === 0 && !loading && (
            <div className="card p-8 text-center text-zinc-400">
              <p>No results found. Try a different search.</p>
            </div>
          )}
        </section>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={handleAuthSuccess} defaultMode={authMode} />
    </main>
  );
}
