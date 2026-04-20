"use client";

import { useEffect, useMemo, useState } from "react";
import { AuthModal } from "../components/AuthModal";
import { ComparisonTable } from "../components/ComparisonTable";
import { SearchBar } from "../components/SearchBar";
import { searchBluff } from "../lib/api";
import { AuthUser, Category, InputMode, Offer, SearchResponse } from "../lib/types";

const voicePrompts: Record<Category, string> = {
  ecom: "iPhone 15 128GB best price",
  qcom: "milk and bread under 500",
  food: "chicken biryani under 300",
  travel: "chennai to mumbai flight tomorrow",
  ticket: "concert tickets this weekend"
};

const trustedByCategory: Record<Category, string[]> = {
  ecom: ["Amazon", "Flipkart"],
  qcom: ["Blinkit", "Zepto"],
  food: ["Swiggy", "Zomato"],
  travel: ["MakeMyTrip", "Ixigo"],
  ticket: ["BookMyShow", "Paytm Insider"]
};

const supportedApps = ["Amazon", "Flipkart", "Croma", "Blinkit", "Zepto", "Instamart", "Swiggy", "Zomato", "EatSure", "MakeMyTrip", "Ixigo", "Cleartrip", "BookMyShow", "Paytm Insider", "District"];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"search" | "cart" | "profile">("search");
  const [query, setQuery] = useState("iPhone 15 128GB best price");
  const [category, setCategory] = useState<Category>("ecom");
  const [mode, setMode] = useState<InputMode>("text");
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cart, setCart] = useState<Offer[]>([]);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

  useEffect(() => {
    const storedUser = window.localStorage.getItem("bluff-user");
    const storedCart = window.localStorage.getItem("bluff-cart");

    if (storedUser) {
      setUser(JSON.parse(storedUser) as AuthUser);
    }

    if (storedCart) {
      setCart(JSON.parse(storedCart) as Offer[]);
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

  const total = useMemo(() => cart.reduce((sum, item) => sum + item.price, 0), [cart]);
  const groupedPlatforms = useMemo(() => Array.from(new Map(cart.map((item) => [item.appName, item.redirectUrl])).entries()), [cart]);

  async function handleSearch() {
    setLoading(true);
    setError(null);
    setCheckoutMessage(null);

    try {
      const response = await searchBluff({
        query,
        category,
        mode,
        userContext: {
          prefersFastDelivery: true,
          priceSensitive: true,
          trustedBrands: trustedByCategory[category]
        }
      });

      setResult(response);
      setActiveTab("search");
    } catch {
      setError("Unable to load comparison right now.");
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceCapture() {
    setQuery(voicePrompts[category]);
  }

  function handleImageUpload(file: File | null) {
    if (!file) {
      setImageFileName(null);
      return;
    }

    setImageFileName(file.name);
    setQuery(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
  }

  function handleAddToCart(offer: Offer) {
    setCart((current) => {
      if (current.some((item) => item.id === offer.id)) {
        return current;
      }

      return [...current, offer];
    });
    setActiveTab("cart");
  }

  function handleRemoveFromCart(id: string) {
    setCart((current) => current.filter((item) => item.id !== id));
  }

  function handleAuthSuccess(nextUser: AuthUser) {
    setUser(nextUser);
    setActiveTab("profile");
  }

  function toggleLinkedApp(appName: string) {
    if (!user) {
      return;
    }

    const linkedApps = user.linkedApps.includes(appName) ? user.linkedApps.filter((item) => item !== appName) : [...user.linkedApps, appName];
    setUser({ ...user, linkedApps });
  }

  function handleUnifiedCheckout() {
    if (!user || user.linkedApps.length === 0) {
      setCheckoutMessage("Link apps in Profile to enable Bluff checkout.");
      return;
    }

    setCheckoutMessage("Demo mode: Bluff would split payment across your linked apps, then confirm each provider order.");
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 md:px-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="text-2xl font-semibold tracking-[0.3em] text-white">BLUFF</div>
        <div className="flex items-center gap-2">
          <button onClick={() => setActiveTab("cart")} className="rounded-xl border border-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:border-red-500">
            Cart {cart.length > 0 ? `(${cart.length})` : ""}
          </button>
          <button onClick={() => (user ? setActiveTab("profile") : setAuthOpen(true))} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600">
            {user ? "Profile" : "Login"}
          </button>
        </div>
      </header>

      <div className="mb-5 flex gap-2">
        {(["search", "cart", "profile"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              if (tab === "profile" && !user) {
                setAuthOpen(true);
                return;
              }

              setActiveTab(tab);
            }}
            className={`rounded-full border px-4 py-2 text-sm capitalize ${activeTab === tab ? "border-red-500 bg-red-600/20 text-red-100" : "border-zinc-800 text-zinc-300"}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "search" && (
        <section className="space-y-5">
          <SearchBar
            query={query}
            setQuery={setQuery}
            category={category}
            setCategory={(value) => {
              setCategory(value);
              setQuery(voicePrompts[value]);
              setResult(null);
              setImageFileName(null);
            }}
            mode={mode}
            setMode={setMode}
            imageFileName={imageFileName}
            onImageUpload={handleImageUpload}
            onVoiceCapture={handleVoiceCapture}
            onSubmit={handleSearch}
            loading={loading}
          />

          {error && <p className="text-sm text-red-300">{error}</p>}

          {result && <ComparisonTable offers={result.offers} onAddToCart={handleAddToCart} />}
        </section>
      )}

      {activeTab === "cart" && (
        <section className="card p-4">
          {cart.length === 0 ? (
            <p className="text-sm text-zinc-400">Your cart is empty.</p>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="text-zinc-400">
                    <tr>
                      <th className="px-3 py-2">Provider</th>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Price</th>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Remove</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((item) => (
                      <tr key={item.id} className="border-t border-zinc-800 text-zinc-200">
                        <td className="px-3 py-2">{item.appName}</td>
                        <td className="px-3 py-2">{item.title}</td>
                        <td className="px-3 py-2">₹{item.price.toFixed(0)}</td>
                        <td className="px-3 py-2">{item.etaMinutes > 0 ? `${item.etaMinutes} min` : item.availability}</td>
                        <td className="px-3 py-2">
                          <button onClick={() => handleRemoveFromCart(item.id)} className="text-red-300 hover:text-red-200">
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 p-4">
                <p className="text-sm text-zinc-400">Total</p>
                <p className="text-2xl font-semibold text-white">₹{total.toFixed(0)}</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={handleUnifiedCheckout} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600">
                    Bluff checkout
                  </button>
                  {groupedPlatforms.map(([platform, url]) => (
                    <a key={platform} href={url} target="_blank" rel="noreferrer" className="rounded-xl border border-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:border-red-500">
                      Open {platform}
                    </a>
                  ))}
                </div>
                {checkoutMessage && <p className="text-sm text-zinc-300">{checkoutMessage}</p>}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === "profile" && (
        <section className="card p-4">
          {!user ? (
            <button onClick={() => setAuthOpen(true)} className="rounded-xl bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600">
              Login / Sign up
            </button>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-zinc-800 p-3">
                  <p className="text-xs text-zinc-400">Name</p>
                  <p className="text-sm text-white">{user.name}</p>
                </div>
                <div className="rounded-xl border border-zinc-800 p-3">
                  <p className="text-xs text-zinc-400">Email</p>
                  <p className="text-sm text-white">{user.email}</p>
                </div>
                <div className="rounded-xl border border-zinc-800 p-3">
                  <p className="text-xs text-zinc-400">Contact</p>
                  <p className="text-sm text-white">{user.contactNumber || "Not added"}</p>
                </div>
              </div>

              <div>
                <p className="mb-3 text-sm text-zinc-300">Linked apps</p>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                  {supportedApps.map((appName) => {
                    const active = user.linkedApps.includes(appName);

                    return (
                      <button key={appName} onClick={() => toggleLinkedApp(appName)} className={`rounded-xl border px-3 py-3 text-left text-sm ${active ? "border-red-500 bg-red-600/20 text-red-100" : "border-zinc-800 text-zinc-300"}`}>
                        {appName}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={handleAuthSuccess} />
    </main>
  );
}
