# BLUFF — Product Source of Truth

> Anyone reading this document should fully understand what BLUFF is, how it works end-to-end, the complete architecture, every feature, every flow, and every rule for building on top of it.

---

## What BLUFF Is

BLUFF is an AI-powered consumer intelligence platform built for the Indian market. The core problem it solves: Indian consumers have to open 10+ apps (Amazon, Flipkart, Blinkit, Zepto, Swiggy, Zomato, Uber, Ola...) to find the best deal. BLUFF brings all of that into one place.

**What users can do:**
- Compare prices for any product across all major Indian e-commerce and quick-commerce platforms in real time
- Navigate products through guided drill-down tiles (no typing needed)
- Get AI-assisted product recommendations and spec comparisons via conversational chat
- Compare multiple products side-by-side (cross-product mode)
- Read and leave product reviews (BluffScore)
- Track daily health habits and get an AI health score (Health Keeper)
- Read curated Indian and global news

**Tagline:** One search. Best deal. Across every app.
**Company:** verssaIA, Chennai
**Live URL:** https://bluff.verssaia.com
**Repository:** https://github.com/rkphariharan/bluff

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite + TailwindCSS 4 |
| Backend (local dev) | Express.js + TypeScript via tsx |
| Backend (production) | Vercel Serverless Functions |
| Database | MongoDB Atlas |
| Primary LLM | Azure OpenAI — gpt-4o |
| Live Price Data | QuickCommerceAPI (primary) |
| Price Fallback | Azure OpenAI knowledge-based estimates |
| News + Product Details | Exa.ai neural search |
| Auth | Custom JWT (HMAC-SHA256, 30-day sessions) |
| Hosting | Vercel Hobby plan |

---

## Environment Variables

```env
AZURE_OPENAI_ENDPOINT=https://pmi1.openai.azure.com/
AZURE_OPENAI_API_KEY=<key>
AZURE_OPENAI_DEPLOYMENT=gpt-4o

QUICKCOMMERCE_API_KEY=<key>
EXA_API_KEY=<key>

MONGODB_URI=mongodb+srv://...
BLUFF_SESSION_SECRET=<secret>
```

---

## Project Structure

```
/
├── server.ts                          # Express entry — local dev only
├── src/main.tsx                       # React root mount
├── src/index.css                      # TailwindCSS v4 + dark neon theme tokens
│
├── api/                               # Vercel serverless functions (production)
│   ├── auth/index.ts                  # signup + login + me — all in one function
│   ├── chat/index.ts                  # POST /api/chat
│   ├── intent/analyze.ts              # POST /api/intent/analyze
│   ├── search/compare.ts              # POST /api/search/compare
│   ├── search/multimodal.ts           # POST /api/search/multimodal
│   ├── search/models.ts               # POST /api/search/models
│   ├── news/search.ts                 # GET  /api/news/search
│   ├── product/details.ts             # GET  /api/product/details
│   ├── health-keeper/evaluate.ts      # POST /api/health-keeper/evaluate
│   ├── health.ts                      # GET  /api/health
│   └── location/reverse.ts            # GET  /api/location/reverse
│
└── bluff/
    ├── server/
    │   ├── lib/
    │   │   ├── llmClient.ts           # Azure OpenAI — generateStructuredJson()
    │   │   └── geminiClient.ts        # Removed — throws errors if called
    │   ├── routes/bluffRoutes.ts      # Express routes for local dev
    │   └── services/
    │       ├── intentService.ts       # Parse search query → structured intent
    │       ├── chatAgentService.ts    # Conversational AI agent
    │       ├── quickCommerceService.ts# QCAPI integration + LLM curation
    │       ├── groundingService.ts    # Azure OpenAI price fallback
    │       ├── modelsService.ts       # Dynamic product model fetching via LLM
    │       ├── exaService.ts          # News + product detail enrichment
    │       ├── multimodalService.ts   # Voice + image → product text
    │       ├── healthService.ts       # Health Keeper AI evaluation
    │       ├── authService.ts         # JWT sign/verify
    │       ├── mongoService.ts        # MongoDB CRUD
    │       └── locationService.ts     # Reverse geocoding via Nominatim
    │
    └── src/
        ├── App.tsx                    # Root component — no-scroll single-panel layout
        ├── types/bluff.ts             # All TypeScript types
        ├── data/
        │   ├── catalogTree.ts         # Hardcoded Vertical→Category→Brand→ProductType
        │   └── indianLocations.ts     # City/pincode presets + GPS lookup
        ├── hooks/useBluffFlow.ts      # Main frontend state machine + comparison cache
        ├── services/api.ts            # Frontend API call wrappers
        └── components/
            ├── search/SearchHeroCard.tsx
            ├── drilldown/CategoryDrilldownPanel.tsx
            ├── drilldown/MultiItemQueuePanel.tsx
            ├── results/ComparisonTable.tsx
            ├── chat/BluffChatPanel.tsx
            ├── news/NewsPanel.tsx
            ├── health/HealthKeeperModal.tsx
            ├── reviewer/BluffScoreModal.tsx
            ├── auth/ProfileModal.tsx
            ├── layout/TopHeader.tsx
            └── location/LocationPromptModal.tsx
```

---

## Vercel Function Limit — CRITICAL

Vercel Hobby plan: **max 12 serverless functions**. Current count: **11**. One slot remaining.

| # | File | Routes handled |
|---|---|---|
| 1 | api/auth/index.ts | POST /api/auth/signup, POST /api/auth/login, GET /api/auth/me |
| 2 | api/chat/index.ts | POST /api/chat |
| 3 | api/intent/analyze.ts | POST /api/intent/analyze |
| 4 | api/search/compare.ts | POST /api/search/compare |
| 5 | api/search/multimodal.ts | POST /api/search/multimodal |
| 6 | api/search/models.ts | POST /api/search/models |
| 7 | api/news/search.ts | GET /api/news/search |
| 8 | api/product/details.ts | GET /api/product/details |
| 9 | api/health-keeper/evaluate.ts | POST /api/health-keeper/evaluate |
| 10 | api/health.ts | GET /api/health |
| 11 | api/location/reverse.ts | GET /api/location/reverse |

**Rule:** Never exceed 12. Auth was merged from 3 files into 1 (routes by URL path) to stay under the limit. Any new endpoint must either use the 1 remaining slot or merge with an existing function.

**Planned:** When Food+Ride is added, merge api/health.ts into api/health-keeper/evaluate.ts to free a slot, then add api/food/index.ts and api/ride/index.ts.

---

## UI Layout — No Scroll Design

The app uses a **fixed full-screen layout** with no page scroll. Everything fits in the viewport.

```
┌─────────────────────────────────────┐
│  TopHeader (fixed, shrink-0)        │
├─────────────────────────────────────┤
│  SearchHeroCard + vertical tabs     │
│  (fixed, shrink-0)                  │
├─────────────────────────────────────┤
│                                     │
│  Content Panel (flex-1, overflow-y) │
│  — only ONE of these shows at once: │
│    • NewsPanel                      │
│    • MultiItemQueuePanel            │
│    • ComparisonTable (results)      │
│    • CategoryDrilldownPanel         │
│                                     │
└─────────────────────────────────────┘
│  Agent Bluff button (fixed, bottom) │
```

Priority order (what shows in the content panel):
1. News — if News vertical is selected
2. Queue — if multi-item queue has items
3. Results — if comparison is loaded or loading
4. Drill-down — default state

This means results replace the drill-down in-place. No scrolling to find results. No stacking of panels.

---

## LLM Architecture

**Single entry point:** All LLM calls go through `generateStructuredJson()` in `llmClient.ts`. Never call Azure OpenAI directly from any service.

```typescript
generateStructuredJson<T>(request: StructuredLlmRequest): Promise<T>
  → Calls Azure OpenAI gpt-4o
  → Parses JSON from response (handles markdown fences, partial JSON)
  → Returns typed T
```

**Gemini is fully removed.** `geminiClient.ts` exists but throws errors on all exports.

**Where LLM is used:**

| Service | Purpose |
|---|---|
| intentService.ts | Parse broken keywords → vertical, category, brand, slots, composedQuery |
| chatAgentService.ts | Conversational AI — product Q&A, drill-down trigger, compare trigger, health/review context |
| quickCommerceService.ts | Curate QCAPI results — filter accessory junk (ecom only) |
| modelsService.ts | Return current product lineup for a brand+productType in India |
| groundingService.ts | Estimate prices when QCAPI not configured |
| exaService.ts | Group same-event news articles, write 2-sentence summaries |
| multimodalService.ts | Identify product from image or voice |
| healthService.ts | Score daily health check-in, return suggestions |

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Status: Azure configured? QCAPI configured? |
| POST | /api/auth/signup | Create account (name + mobile → JWT) |
| POST | /api/auth/login | Login (mobile → JWT) |
| GET | /api/auth/me | Verify JWT → return user |
| POST | /api/intent/analyze | Parse query → intent + slots |
| POST | /api/search/compare | Live price comparison via QCAPI or LLM fallback |
| POST | /api/search/models | Dynamic model list for brand+productType |
| POST | /api/search/multimodal | Voice/image → recognized product text |
| POST | /api/chat | Conversational AI with full context |
| GET | /api/news/search?q= | News articles — deduped, summarised, sorted |
| GET | /api/product/details?q= | Product spec enrichment from web via Exa |
| POST | /api/health-keeper/evaluate | AI health score from daily check-in |
| GET | /api/location/reverse?lat=&lon= | GPS coords → city + pincode |


---

## Feature 1 — Search Strip

The search bar at the top of the app. User types any product keyword — broken, partial, or complete — and taps **Bluff**.

**Full flow:**
```
User types "galaxy s25" → taps Bluff
  ↓
POST /api/intent/analyze
  → Azure OpenAI parses the query
  → Returns:
      queryMode: "search" | "chat"
      normalizedProduct: "Samsung Galaxy S25"
      detectedVertical: "ecom"
      detectedCategory: "Electronics"
      detectedBrand: "Samsung"
      missingSlots: [{key:"storage", label:"Storage", options:["128GB","256GB","512GB"]}]
      composedQuery: "Samsung Galaxy S25"
      queueItems: [] (empty for single product)
  ↓
If queryMode = "chat" → redirect to Agent Bluff chat
If missingSlots present → show slot tiles for user to fill
Once all slots filled or skipped:
  ↓
POST /api/search/compare
  → QuickCommerceAPI (if key configured)
      ecom platforms: Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio
      qcom platforms: BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart
  → LLM curation pass (ecom only) — filters phone cases, cables, accessories
  → If QCAPI not configured → Azure OpenAI estimates from training knowledge
  ↓
ComparisonTable renders in the content panel
```

**Multi-item queue:** If user types "keyboard, milk, amul butter 500g" (multiple items), intent engine returns `queueItems[]`. Each item gets its own card in `MultiItemQueuePanel`. Complete items (brand+product+variant all present) auto-compare immediately. Incomplete items show slot tiles to fill.

**Strip ↔ Tile sync (bidirectional):**
- Strip → Tiles: After intent analysis, detected brand/category auto-selects matching tiles on screen
- Tiles → Strip: Selected tokens (brand, model, variant) appear as chips on the search strip

**Comparison cache:** Results cached in `useRef` Map keyed by `query|vertical|pincode`. Same product searched again in the same session is served instantly from cache — no API call.

---

## Feature 2 — Category Drill-Down Tiles

Navigate to any product without typing. Tap tiles top-down.

**Full navigation tree:**
```
Vertical tab (Ecom / Qcom)
  ↓
Category tiles
  Ecom: Electronics, Apparels, Home & Kitchen, Beauty & Personal Care,
        Sports & Outdoors, Books & Media, Toys & Games, Accessories
  Qcom: Dairy & Bakery, Fruits & Vegetables, Staples & Grocery,
        Snacks & Beverages, Personal Care, Household & Cleaning
  ↓
Brand tiles (from catalogTree.ts — hardcoded)
  Ecom example: Apple, Samsung, Google, OnePlus, Dell, HP, Sony...
  Qcom example: Amul, Nandini, Mother Dairy, Britannia, iD Fresh...
  ↓
Product Type tiles (from catalogTree.ts — hardcoded)
  Example: Apple → iPhone, iPad, MacBook, AirPods, Apple Watch
  ↓
Model tiles [DYNAMIC — fetched from LLM via /api/search/models]
  Example: Apple iPhone → iPhone 16, iPhone 16 Pro, iPhone 17, iPhone 17 Pro Max...
  ↓
Variant tiles (from LLM model data)
  Example: iPhone 17 → 128GB, 256GB, 512GB
  ↓
Auto-triggers compare → ComparisonTable
```

**What is hardcoded vs dynamic:**
- Hardcoded: Vertical → Category → Brand → Product Type (in `catalogTree.ts`)
- Dynamic: Model list and variants — fetched from Azure OpenAI on demand via `modelsService.ts`

**Model cache:** Module-level `Map` in `CategoryDrilldownPanel.tsx` keyed by `brand|productType|vertical`. Going back and forward does NOT re-call the API. Cache lives for the browser session.

**QCOM drill-down:** For quick commerce, the path is shorter — Vertical → Category → Brand → directly compare. No product type or model step. QCAPI returns live stock and prices by pincode.

**Drill-down from chat:** When Agent Bluff detects a brand+product type exploration request (e.g. "tell me about Samsung washing machine"), it sets `autoTriggerDrilldown: true`. The chat minimizes to button, the home screen loads drill-down tiles at the correct brand+category level. `triggerDrilldownFromChat()` in `useBluffFlow.ts` handles this — it finds the matching category, sets the brand, and if only one product type exists for that brand it auto-selects it too.

---

## Feature 3 — QuickCommerceAPI Integration

**Valid platform names (exact strings QCAPI accepts):**
- Qcom: `BlinkIt, Zepto, Swiggy, BigBasket, DMart, JioMart, Minutes`
- Ecom: `Amazon, Nykaa, Myntra, Flipkart, Meesho, Ajio, MyntraNow, Tira, FirstCry`
- Electronics only: `RelianceDigital, Croma, Vivo, OnePlus` (item details by ID, not search)

**Bluff uses for ecom:** Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio
**Bluff uses for qcom:** BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart

**Ecom query cleaning:** Before sending to QCAPI, verbose RAM/storage specs are stripped from the query. Example: "Samsung Galaxy S23+ 8GB RAM + 256GB Storage" → "Samsung Galaxy S23+". This prevents QCAPI from returning zero results for over-specified queries.

**Qcom — no LLM curation:** Grocery items have no accessory junk problem. LLM curation is skipped entirely for qcom. (Previously it was incorrectly filtering out "Salted Butter" as not matching "Amul Butter 500g".)

**Ecom — LLM curation:** `curateListingsWithGemini()` runs after QCAPI for electronics/apparel. It filters phone cases, screen guards, cables, chargers when user searched for the actual device. Returns `keep: true/false` + `variantLabel` per listing.

**Location handling:**
- Qcom: exact pincode passed (darkstore availability is pincode-specific)
- Ecom: city-level lat/lon (national delivery, pincode less critical)

**Fallback:** If QCAPI key not configured, `groundingService.ts` uses Azure OpenAI to estimate prices from training knowledge. Clearly labelled as estimates.

---

## Feature 4 — Multi-Product Comparison

**Cross-platform (default mode):** One product compared across all platforms. Single `ComparisonTable` with per-platform rows. Each row is expandable to show color/variant options.

**Cross-product mode:** Multiple products, each with its own collapsible comparison card. User switches to "Cross-Product" toggle, then picks models from tiles. After adding first product to basket:
- Same brand → returns to model level (pick another model from same brand)
- Different brand → returns to brand level (pick a different brand)

**Multi-select toggle in tiles:** At the model tile step, a "Multi-select" button appears. When ON, tapping tiles adds them to a local selection set. A "Compare N products" button appears once 2+ are selected. Works in both cross-platform and cross-product modes.

**Collapsible result cards:** Each product in a multi-product comparison is shown as a tile (minimized, showing product name + best price). Tap to expand the full platform table. Tap again to minimize. Each card has a close button. No scrolling past results — everything is in-place.

**Double brand prevention:** When building basket query from model tiles, the code checks if the model label already starts with the brand name before prepending it. Prevents "Samsung Samsung Galaxy S23+".

---

## Feature 5 — Agent Bluff (Chat)

Conversational AI powered by Azure OpenAI via `chatAgentService.ts`.

**Scope — what it answers:**
- Any consumer product specs, features, comparisons (uses LLM training knowledge directly — no API call needed for common products)
- Price estimates and value-for-money opinions
- Indian e-commerce platform info and delivery comparisons
- Health Keeper results — if user has done a check-in, agent can answer follow-up questions about their score, pillars, suggestions
- Product reviews — summarises BluffScore review data when asked
- Greetings — welcomes user, asks what they want to bluff

**Scope — what it denies:**
Coding, math, politics, weather, jokes, general trivia, medical advice unrelated to products. One polite sentence: "I can only answer questions about products, specs, comparisons, your health score, or product reviews."

**Three action triggers the LLM can set:**

1. `autoTriggerDrilldown: true` — user wants to explore a brand+product type
   - Sets `drilldownBrand`, `drilldownCategory`, `drilldownVertical`
   - Chat minimizes to button (session preserved)
   - Home screen loads drill-down tiles at correct level
   - Example: "tell me about Samsung washing machine" → loads Samsung → Home & Kitchen → Washing Machines

2. `autoTriggerCompare: true` — user wants to compare prices
   - Sets `suggestedSearchQuery`, `suggestedVertical`, `suggestedProducts`
   - Chat closes, `runComparison()` fires
   - Example: "compare prices for iPhone 17" → triggers compare

3. `suggestedQueueItems[]` — user listed multiple products
   - Chat closes, `loadQueueItems()` fires
   - Home screen shows multi-item queue panel
   - Example: "compare keyboard, milk, amul butter" → queue with 3 cards

**Exa fallback for deep specs:** When LLM is uncertain about very specific technical specs (e.g. exact RPM of a washing machine model), it sets `needsExaFallback: true`. `getProductDetailsExa()` is called and web-sourced spec info is appended to the reply.

**Context sent with every message:**
- Last 10 conversation turns
- Active comparison table on screen (query, summary, top 5 offers with prices/ETAs)
- Last Health Keeper evaluation (score, pillars, suggestions, screen note)
- Recent BluffScore reviews (product name, rating, review text, username)
- User name, city, pincode

**Session persistence:** Active session (sessionId + all messages) saved to `localStorage` on every message via `writeActiveSession()`. When user closes and reopens chat, same session resumes. Agent Bluff button shows message count when session has messages. "New" button starts fresh session (old one moves to History).

**Chat history:** Up to 25 sessions in `localStorage`. History tab shows all sessions. Sessions auto-save on every message and on new chat start.

---

## Feature 6 — News Panel

Triggered by selecting the **News** vertical tab.

**Filters:** India 🇮🇳 / Global 🌍 toggle + category pills (All, Tech, Politics, Business, Sports, Entertainment, Science).

**Query building (`buildQuery()` in NewsPanel.tsx):**
```
India + Tech   → "technology news India"
India + All    → "top stories news India"
Global + Tech  → "technology news world"
Global + All   → "top stories news world"
```

**Server-side flow (`exaService.searchNewsExa()`):**
```
1. Check in-memory cache (20 min TTL)
   → If fresh: return cached articles
   → If stale: do incremental fetch (startPublishedDate = last fetch time)
   → If first time: full fetch

2. Exa neural search (20 results)
   → India queries: excludeDomains = [indianexpress.com, thehindu.com,
     hindustantimes.com, timesofindia.com] to avoid daily digest/roundup pages
   → Fallback: if < 6 results, retry without excludeDomains

3. deduplicateAndSummarise() via Azure OpenAI
   → Groups articles that cover the SAME specific event
   → Writes 2-sentence plain-English summary per story
   → Lists all outlets that covered each story in allSources[]
   → maxTokens: 4500

4. Sort latest-first by publishedDate

5. Deduplicate images — same image URL not shown twice across cards

6. Merge with existing cached articles (incremental update)
   → New articles prepended, deduped by URL, max 30 stories kept
```

**Client-side cache (`NewsPanel.tsx`):** `useRef` Map keyed by query string. Switching between India/Global or category tabs serves from client cache instantly — zero API calls. Only first load or manual refresh button hits the server.

**Article card:**
- Collapsed: thumbnail (64×64), title, 2-line summary, source count, date
- Expanded: full-width article image, full summary, all outlet source buttons (tap to open original)

**Auto-refresh:** Every 20 minutes in background.

---

## Feature 7 — Health Keeper

Daily health check-in modal. Tracks: water intake, food (home-cooked vs outside, restaurant tier), commute mode/duration, sleep (from/to + quality stars), screen time (device + from/to), physical activity (type + from/to).

**Local scoring:** Water (max 20pts), food (max 30pts), sleep (max 35pts + quality bonus 10pts). Score 0–100.

**LLM evaluation:** `POST /api/health-keeper/evaluate` → Azure OpenAI returns `overallScorePct`, pillar scores (air, water, food, sleep), `screenBalanceNote`, `summary`, `suggestions[]`, `disclaimer`.

**Chat integration:** After check-in, evaluation result is passed to every chat message as context. User can ask Agent Bluff: "why is my water score low?", "what should I eat today?" — agent answers directly from the eval data.

**Callback chain:** `HealthKeeperModal` → `onEvalComplete` → `App.tsx` state → `BluffChatPanel` prop → `sendBluffChatApi` payload → `chatAgentService` context.

---

## Feature 8 — BluffScore (Reviews)

Community product review system. Users rate products (1–5 stars) and write reviews.

**Chat integration:** Review list (product name, rating, review text, username) passed to every chat message. Agent Bluff can answer "what do people think of iPhone 17?" by reading the review data.

**Current state:** Reviews stored in React component state, pre-seeded with sample data. Full MongoDB persistence planned.

**Callback chain:** `BluffScoreModal` → `onReviewsChange` → `App.tsx` state → `BluffChatPanel` prop → chat context.

---

## Feature 9 — Auth

Mobile number based. No OTP SMS yet (OTP logged to console — MSG91 integration pending).

**Signup flow:** Name + mobile → validate → check duplicate in MongoDB → create user → sign JWT → return token + user object.

**Login flow:** Mobile → find in MongoDB → sign JWT → return token + user object.

**JWT:** HMAC-SHA256. Payload: `{uid, exp}`. 30-day expiry. Stored in `localStorage`. Verified on every authenticated request via `verifySessionToken()`.

**All three auth endpoints** handled by single Vercel function `api/auth/index.ts` routing by URL path (`/api/auth/signup`, `/api/auth/login`, `/api/auth/me`).

---

## Feature 10 — Location

- GPS: browser `navigator.geolocation` → `POST /api/location/reverse` → OpenStreetMap Nominatim → city + pincode
- Manual: user enters pincode → `getLocationFromPincode()` → city lookup
- Fallback: nearest city anchor from hardcoded list (Bengaluru, Chennai, Mumbai, Delhi, Hyderabad, Pune, Kolkata)
- Used for: QCAPI pincode (qcom darkstore availability) + lat/lon for all compare calls

---

## Caching Strategy

| Cache | Where | Key | TTL | Purpose |
|---|---|---|---|---|
| Comparison results | `useBluffFlow` useRef Map | `query\|vertical\|pincode` | Session | No re-fetch for same product |
| Dynamic model tiles | `CategoryDrilldownPanel` module Map | `brand\|productType\|vertical` | Session | No re-fetch on back navigation |
| News (server) | `exaService` in-memory Map | query string | 20 min | Incremental fetch after expiry |
| News (client) | `NewsPanel` useRef Map | query string | Session | Instant tab switching |

---

## Complete Data Flow

```
USER INPUT
  Strip: type keyword → tap Bluff
  Tiles: tap category → brand → product type → model → variant
  Chat: type message → Agent Bluff responds
  Image/Voice: upload → multimodal API → recognized text
         ↓
   useBluffFlow.ts (state machine)
         ↓
   POST /api/intent/analyze
         ↓ Azure OpenAI
   Intent: vertical, category, brand, slots, composedQuery, queryMode
         ↓
   POST /api/search/compare
         ↓
   QuickCommerceAPI
     ecom → Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio
     qcom → BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart
         ↓
   LLM curation (ecom only) — filter accessory junk
         ↓
   ComparisonTable (replaces drill-down in content panel)

CHAT PATH:
   POST /api/chat → Azure OpenAI
     context: comparison on screen + health eval + reviews + history
         ↓
   autoTriggerDrilldown → triggerDrilldownFromChat() → tiles load
   autoTriggerCompare   → runComparison() → results load
   suggestedQueueItems  → loadQueueItems() → queue panel loads
   needsExaFallback     → getProductDetailsExa() → appended to reply
```

---

## Vertical Coverage

| Vertical | Platforms | Data Source | Status |
|---|---|---|---|
| Ecom | Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio | QuickCommerceAPI | ✅ Live |
| Qcom | BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart | QuickCommerceAPI | ✅ Live |
| News | India + Global, 7 categories | Exa.ai | ✅ Live |
| Food | Swiggy, Zomato | Provider internal APIs | 🔧 In progress |
| Ride | Uber, Ola, Rapido | Provider internal APIs | 🔧 In progress |
| Ticket | BookMyShow, IRCTC | TBD | 🔲 Future |
| Media | TBD | TBD | 🔲 Future |

---

## Food & Ride Integration — Architecture

**Decision:** Web-based. No mobile app required. Provider tokens stored in MongoDB.

**Why web works:** CORS is not an issue because all provider API calls go server→provider, not browser→provider. Token stored server-side in MongoDB against the user's account.

**MongoDB schema addition:**
```typescript
providerTokens: {
  swiggy?:  { token: string; refreshToken?: string; savedAt: Date };
  zomato?:  { token: string; refreshToken?: string; savedAt: Date };
  uber?:    { token: string; refreshToken?: string; savedAt: Date };
  ola?:     { token: string; refreshToken?: string; savedAt: Date };
  rapido?:  { token: string; refreshToken?: string; savedAt: Date };
}
```

**Token rotation:** When provider API returns 401/403, Bluff deletes the expired token from DB and prompts user to re-authenticate via OTP. New token saved, original request retried.

**OTP auth flow (same for all providers):**
```
1. User taps "Connect Swiggy" in Bluff
2. User enters their Swiggy-registered mobile number
3. Bluff backend calls Swiggy internal OTP endpoint
4. User receives OTP from Swiggy directly
5. User enters OTP in Bluff
6. Bluff backend calls Swiggy OTP verify → receives auth token
7. Token saved to MongoDB against user's Bluff account
8. Bluff proxies Swiggy API calls using this token
```

**New files to create:**
- `bluff/server/services/foodService.ts` — Swiggy + Zomato proxy
- `bluff/server/services/rideService.ts` — Uber + Ola + Rapido proxy
- `bluff/server/services/providerAuthService.ts` — OTP initiate + verify + token CRUD
- `api/food/index.ts` — /api/food/compare + /api/food/auth (1 function)
- `api/ride/index.ts` — /api/ride/compare + /api/ride/auth (1 function)
- `bluff/src/components/food/FoodPanel.tsx`
- `bluff/src/components/ride/RidePanel.tsx`
- `bluff/src/components/auth/ProviderConnectModal.tsx`

**Vercel function count:** 11 (current) + 2 (food + ride) = 13 → exceeds limit.
Fix: merge `api/health.ts` into `api/health-keeper/evaluate.ts` → back to 12.

**Legal note:** Uses provider internal/private APIs (reverse-engineered). Risk: ToS violation, API changes. Start with Swiggy food to validate.

---

## Planned Upgrades

### Android Assistant App
Bluff as a system assistant like Gemini/Bixby. Long-press home → full-screen overlay. Two modes: Assistant (voice/text AI) and Normal (full Bluff UI). Uses `VoiceInteractionService`, `ACTION_ASSIST`, `SYSTEM_ALERT_WINDOW`. Voice pipeline: Azure Speech STT → Azure OpenAI → Bluff APIs → Azure Speech TTS.

### APK Distribution
Build with Expo EAS → host APK on Bluff website → user sideloads. No Play Store needed initially.

---

## Known Issues

1. **OTP SMS not sent** — logged to console only. Need MSG91 or similar.
2. **BluffScore reviews not in MongoDB** — component state only, pre-seeded samples.
3. **Firebase auth wired but unused** — `App.tsx` has Firebase imports. Needs cleanup.
4. **Health Keeper modal** — uses local scoring formula. Full LLM eval endpoint exists but modal doesn't call it yet. Needs wiring.

---

## Rules for Building on BLUFF

1. **New API endpoint:** Check `vercel.json` function count. Must stay ≤ 12. Merge with existing if needed.
2. **New LLM call:** Always use `generateStructuredJson()` from `llmClient.ts`. Never call Azure OpenAI directly.
3. **New QCAPI platform:** Only use valid platform names: `BlinkIt, Zepto, Swiggy, BigBasket, DMart, JioMart, Minutes, Amazon, Nykaa, Myntra, Flipkart, Meesho, Ajio, MyntraNow, Tira, FirstCry`. Croma and RelianceDigital are NOT valid for search.
4. **New chat capability:** Update system prompt + response schema in `chatAgentService.ts` + `ChatAgentResponse` type in `bluff.ts`.
5. **New news category/region:** Update `buildQuery()` in `NewsPanel.tsx` + `searchNewsExa()` in `exaService.ts`.
6. **No page scroll:** All new UI panels must fit within the content panel (`flex-1 overflow-y-auto`). Never add panels that stack below the content panel in `App.tsx`.
7. **This document:** Update `bluff_details.md` whenever a feature is added, a flow changes, or a new service/API is introduced. This is the source of truth.

---

## Key Files Quick Reference

| File | What it does |
|---|---|
| `bluff/server/lib/llmClient.ts` | All LLM calls — `generateStructuredJson()` |
| `bluff/server/services/intentService.ts` | Parse search query → structured intent |
| `bluff/server/services/chatAgentService.ts` | Chat AI — all triggers, Exa fallback, health/review context |
| `bluff/server/services/quickCommerceService.ts` | QCAPI — query cleaning, platform routing, LLM curation |
| `bluff/server/services/modelsService.ts` | Dynamic model list via LLM |
| `bluff/server/services/exaService.ts` | News — incremental fetch, dedup, summarise, image dedup, sort |
| `bluff/server/services/groundingService.ts` | Azure OpenAI price fallback |
| `bluff/src/hooks/useBluffFlow.ts` | Frontend state machine — comparison cache, drill-down, queue |
| `bluff/src/components/chat/BluffChatPanel.tsx` | Chat UI — session persistence, drill-down trigger |
| `bluff/src/components/drilldown/CategoryDrilldownPanel.tsx` | Tile drill-down — dynamic models, multi-select, model cache |
| `bluff/src/components/results/ComparisonTable.tsx` | Collapsible per-product comparison cards |
| `bluff/src/components/news/NewsPanel.tsx` | News — client cache, full image expand, filters |
| `bluff/src/data/catalogTree.ts` | Hardcoded Vertical→Category→Brand→ProductType catalog |
| `bluff/src/App.tsx` | Root — no-scroll layout, single content panel, state wiring |
| `api/auth/index.ts` | Merged auth handler (signup + login + me) |
| `vercel.json` | Serverless function config — 11 functions |
