# BLUFF — Product Source of Truth

## What BLUFF Is

BLUFF is an AI-powered consumer intelligence platform built for the Indian market. It helps users compare prices across e-commerce and quick-commerce platforms, explore products through guided drill-down tiles, get AI-assisted recommendations via conversational chat, read and leave product reviews (BluffScore), track daily health habits (Health Keeper), and stay updated with curated news.

The core idea: instead of switching between 10+ apps to find the best deal, BLUFF brings everything into one place — search, compare, decide.

**Tagline:** One search. Best deal. Across every app.
**Company:** verssaIA (Chennai)
**Live URL:** https://bluff.verssaia.com

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite + TailwindCSS 4 |
| Backend | Express.js + TypeScript (tsx) — local dev |
| Serverless | Vercel Serverless Functions (production) |
| Database | MongoDB Atlas |
| Primary LLM | Azure OpenAI (gpt-4o) |
| Price Data | QuickCommerceAPI (primary) → Azure OpenAI fallback |
| News & Product Details | Exa.ai |
| Auth | Custom JWT (30-day sessions) + MongoDB |
| Hosting | Vercel (Hobby plan — max 12 serverless functions) |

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
├── server.ts                          # Express entry (local dev only)
├── src/main.tsx                       # React mount
├── src/index.css                      # TailwindCSS v4 dark-neon theme
├── api/                               # Vercel serverless functions (production)
│   ├── auth/index.ts                  # signup + login + me (merged, 1 function)
│   ├── chat/index.ts                  # POST /api/chat
│   ├── intent/analyze.ts              # POST /api/intent/analyze
│   ├── search/compare.ts              # POST /api/search/compare
│   ├── search/multimodal.ts           # POST /api/search/multimodal
│   ├── search/models.ts               # POST /api/search/models
│   ├── news/search.ts                 # GET /api/news/search
│   ├── product/details.ts             # GET /api/product/details
│   ├── health-keeper/evaluate.ts      # POST /api/health-keeper/evaluate
│   ├── health.ts                      # GET /api/health (status check)
│   └── location/reverse.ts            # GET /api/location/reverse
└── bluff/
    ├── server/
    │   ├── lib/
    │   │   └── llmClient.ts           # Azure OpenAI client + generateStructuredJson()
    │   ├── routes/bluffRoutes.ts      # Express routes (local dev)
    │   └── services/
    │       ├── intentService.ts       # Search intent analysis
    │       ├── chatAgentService.ts    # Conversational AI agent
    │       ├── quickCommerceService.ts# QCAPI integration + LLM curation
    │       ├── groundingService.ts    # Azure OpenAI fallback pricing
    │       ├── modelsService.ts       # Dynamic product model fetching
    │       ├── exaService.ts          # News + product detail enrichment
    │       ├── multimodalService.ts   # Voice + image search
    │       ├── healthService.ts       # Health Keeper evaluation
    │       ├── authService.ts         # JWT auth
    │       ├── mongoService.ts        # MongoDB operations
    │       └── locationService.ts     # Reverse geocoding
    └── src/
        ├── App.tsx                    # Root component + state orchestration
        ├── types/bluff.ts             # All TypeScript types
        ├── data/
        │   ├── catalogTree.ts         # Hardcoded category/brand catalog
        │   └── indianLocations.ts     # City/pincode presets
        ├── hooks/useBluffFlow.ts      # Main frontend state machine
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

## Vercel Function Limit

Vercel Hobby plan allows max **12 serverless functions**. Current count: **11**.

| Function | Route |
|---|---|
| api/auth/index.ts | /api/auth/signup, /api/auth/login, /api/auth/me |
| api/chat/index.ts | /api/chat |
| api/intent/analyze.ts | /api/intent/analyze |
| api/search/compare.ts | /api/search/compare |
| api/search/multimodal.ts | /api/search/multimodal |
| api/search/models.ts | /api/search/models |
| api/news/search.ts | /api/news/search |
| api/product/details.ts | /api/product/details |
| api/health-keeper/evaluate.ts | /api/health-keeper/evaluate |
| api/health.ts | /api/health |
| api/location/reverse.ts | /api/location/reverse |

Auth was merged from 3 separate files (login.ts, signup.ts, me.ts) into one index.ts that routes by URL path to stay under the limit.

**Rule:** Any new API endpoint must replace an existing one or the auth/health functions must be further merged. Do not exceed 12.

---

## Core Features & How They Work

### 1. Search Strip

User types a product keyword (broken or complete) in the search bar and taps **Bluff**.

**Flow:**
```
User types "galaxy s25" → taps Bluff
  → POST /api/intent/analyze
    → Azure OpenAI parses intent
    → Returns: normalizedProduct, detectedVertical, detectedCategory,
               detectedBrand, missingSlots[], composedQuery, queryMode
  → If queryMode = "chat" → redirects to BluffChat
  → If missingSlots present → shows slot tiles for user to fill
  → Once slots filled or skipped → POST /api/search/compare
    → QuickCommerceAPI (if configured) → live prices, images, variants
    → LLM curation pass (ecom only) → filters accessory junk
    → If QCAPI not configured → Azure OpenAI estimates
  → ComparisonTable rendered
```

**Multi-item queue:** If user types "keyboard, milk, butter" (multiple items), intent engine returns `queueItems[]` instead of a single product. Each item gets its own card in `MultiItemQueuePanel`. Complete items auto-compare immediately. Incomplete items show slot tiles.

**Comparison cache:** Results are cached in a `useRef` Map keyed by `query|vertical|pincode`. Same product searched again within the session is served from cache — no API call.

---

### 2. Category Drill-Down Tiles

Top-down navigation without typing:

```
Vertical tab (Ecom / Qcom)
  → Category tiles (Electronics, Dairy & Bakery, Home & Kitchen...)
    → Brand tiles (Samsung, Apple, Amul...)
      → Product Type tiles (Smartphones, Washing Machines, Butter...)
        → Model tiles [DYNAMIC — fetched from LLM]
          → Variant tiles (128GB, 256GB, Front Load, Top Load...)
            → auto-triggers compare
```

**Hardcoded part:** Vertical → Category → Brand → Product Type. Defined in `catalogTree.ts`.

**Dynamic part:** After Product Type is selected, `DynamicModelStep` component calls `POST /api/search/models` → `modelsService.ts` → Azure OpenAI returns current model lineup for that brand+productType in India (e.g. Apple iPhone → [iPhone 16, iPhone 16 Pro, iPhone 17, iPhone 17 Pro Max...]). Results are cached in a module-level `Map` keyed by `brand|productType|vertical` — going back and forward does not re-call the API.

**QCOM flow:** For quick commerce (grocery/dairy), drill-down goes Vertical → Category → Brand → directly to compare (no product type / model step needed). QCAPI returns live stock and prices by pincode.

**Strip ↔ Tile sync (bidirectional):**
- Strip → Tiles: When user types and hits Bluff, intent analysis detects brand/category and auto-selects matching tiles (`syncStripToTiles`)
- Tiles → Strip: Selected tokens appear as chips on the strip (brand, model, variant)

---

### 3. QuickCommerceAPI Integration

**Ecom platforms:** Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio

**Qcom platforms:** BlinkIt, Zepto, Swiggy (Instamart), BigBasket, JioMart, DMart

**Key behaviours:**
- **Ecom query cleaning:** Before sending to QCAPI, verbose RAM/storage specs are stripped from the query (e.g. "Samsung Galaxy S23+ 8GB RAM + 256GB Storage" → "Samsung Galaxy S23+"). This prevents QCAPI from returning zero results for over-specified queries.
- **Qcom — no LLM curation:** Grocery items don't have accessory junk. LLM curation (which filters accessories) is skipped entirely for qcom. This was the root cause of qcom returning 0 results — the LLM was incorrectly filtering out "Salted Butter" as not matching "Amul Butter 500g".
- **Ecom — LLM curation:** For electronics/apparel, `curateListingsWithGemini()` runs after QCAPI to filter out phone cases, screen guards, cables etc. when user searched for the actual device.
- **Location:** Qcom uses exact pincode (darkstore availability is pincode-specific). Ecom uses city-level lat/lon (national delivery, pincode less critical).
- **Fallback:** If QCAPI is not configured, `groundingService.ts` uses Azure OpenAI to estimate prices from training knowledge.

---

### 4. Multi-Product Comparison

**Cross-platform (default):** One product compared across all platforms. Single `ComparisonTable` with per-platform rows. Each row is expandable to show color/variant options.

**Cross-product:** Multiple products compared, each with its own collapsible table card. User selects "Cross-Product" mode toggle, then picks multiple models from the tile drill-down. After adding first product to basket:
- Same brand → returns to model level (pick another model from same brand)
- Different brand → returns to brand level (pick a different brand)

**Multi-select in tiles:** At the model tile step, a "Multi-select" toggle appears. When ON, tapping tiles adds them to a selection set. A "Compare N products" button appears once 2+ are selected. This works in both cross-platform and cross-product modes.

**Collapsible cards:** Each product in a multi-product comparison is shown as a tile (minimized by default, showing product name + best price). Tap to expand the full platform comparison table. Tap again to minimize. Each card has a close button.

---

### 5. Agent Bluff (Chat)

Conversational AI powered by Azure OpenAI via `chatAgentService.ts`.

**What it can answer:**
- Any consumer product specs, features, comparisons (uses LLM training knowledge directly)
- Price estimates and value-for-money opinions
- Indian e-commerce platform info
- Health Keeper results (if user has done a check-in — score, pillars, suggestions)
- Product reviews (from BluffScore data)
- Greetings

**What it denies:** Coding, math, politics, weather, jokes, general trivia, medical advice unrelated to products. Responds with one polite sentence redirecting to products.

**Drill-down trigger:** When user asks about a brand+product type to explore (e.g. "tell me about Samsung washing machine"), the LLM sets `autoTriggerDrilldown: true` with `drilldownBrand`, `drilldownCategory`, `drilldownVertical`. The chat minimizes to button, the home screen loads the drill-down tiles at the correct brand+category level. Chat session is preserved — user can reopen and continue.

**Exa fallback for deep specs:** When user asks very specific technical specs the LLM is uncertain about (e.g. exact RPM of a specific washing machine model), LLM sets `needsExaFallback: true`. The service calls `getProductDetailsExa()` and appends web-sourced spec info to the reply.

**Context passed to every chat message:**
- Last 10 conversation turns
- Active comparison table on screen (query, summary, top 5 offers with prices/ETAs)
- Last Health Keeper evaluation (score, pillars, suggestions)
- Recent BluffScore reviews (product name, rating, review text)
- User name, city, pincode

**Session persistence:** Active chat session (sessionId + messages) is saved to `localStorage` on every message. When user closes and reopens the chat, the same session resumes. The Agent Bluff button shows message count when session has messages. "New" button starts a fresh session (old one moves to History).

**Chat history:** Up to 25 sessions stored in `localStorage`. Accessible via History tab. Sessions auto-save on every message and on new chat start.

**Multi-item queue from chat:** When user lists multiple products to compare (e.g. "compare prices for keyboard, milk, butter"), LLM returns `suggestedQueueItems[]`. Chat closes, home screen loads the multi-item queue panel with each product as a card.

---

### 6. News Panel

Triggered by selecting the **News** vertical tab.

**Regions:** India 🇮🇳 / Global 🌍 toggle.

**Categories:** All, Tech, Politics, Business, Sports, Entertainment, Science.

**How it works:**
```
User selects India + Tech
  → buildQuery() → "technology news India"
  → GET /api/news/search?q=technology+news+India
    → exaService.searchNewsExa()
      → Exa neural search (20 results)
      → excludeDomains for India (indianexpress, thehindu, hindustantimes, timesofindia)
        to avoid daily digest/roundup pages and get individual story articles
      → Fallback: if < 6 results, retry without excludeDomains
      → deduplicateAndSummarise() → Azure OpenAI groups same-event articles,
        writes 2-sentence plain-English summaries, lists all outlets per story
      → Sort latest-first by publishedDate
      → Deduplicate images (same image URL not shown twice)
      → Cache result for 20 minutes
  → NewsPanel renders article cards
```

**Incremental fetch:** On subsequent fetches (after cache expires), `startPublishedDate` is passed to Exa so only articles newer than the last fetch are retrieved. New articles are merged with existing cached ones (deduped by URL, re-sorted latest-first, max 30 stories kept).

**Client-side cache:** `NewsPanel` uses a `useRef` Map keyed by query string. Switching between India/Global or category tabs serves from client cache instantly — no API call. Only first load or manual refresh hits the server.

**Article display:**
- Collapsed: thumbnail image (16×16), title, 2-line summary, source count, date
- Expanded: full-width article image, full summary, all outlet source buttons (click to open original article)

**Auto-refresh:** Every 20 minutes in background.

---

### 7. Health Keeper

Daily health check-in modal. Tracks: water intake, food (home-cooked vs outside, restaurant tier), commute mode/duration, sleep (from/to time + quality rating), screen time (device type, from/to), physical activity (type, from/to).

**Scoring:** Local calculation based on entries — water (max 20pts), food (max 30pts), sleep (max 35pts + quality bonus 10pts). Score 0–100.

**LLM evaluation:** `POST /api/health-keeper/evaluate` → Azure OpenAI evaluates the full check-in and returns `overallScorePct`, pillar scores (air, water, food, sleep), `screenBalanceNote`, `summary`, `suggestions[]`, `disclaimer`.

**Chat integration:** After a health check-in, the evaluation result (score, pillars, summary, suggestions) is passed to every chat message as context. User can ask Agent Bluff follow-up questions about their health score ("why is my water score low?", "what should I eat?") and get direct answers.

---

### 8. BluffScore (Reviews)

Community product review system. Users rate products (1–5 stars) and write reviews. Other users browse reviews before buying.

**Chat integration:** The current review list (product name, rating, review text, username) is passed to every chat message as context. When user asks "what do people think of iPhone 17?", Agent Bluff reads the review data and summarises it.

**Current state:** Review data is stored in component state (pre-seeded with sample reviews). Full MongoDB persistence for reviews is planned.

---

### 9. Auth

Mobile number based. No OTP SMS (OTP logged to console — MSG91 integration pending).

**Flow:** User enters name + mobile → account created in MongoDB → JWT token returned → stored in `localStorage` → 30-day session.

**JWT:** HMAC-SHA256 signed, payload contains `uid` + `exp`. Verified on every authenticated request.

**All three auth endpoints** (signup, login, me) are handled by a single Vercel function `api/auth/index.ts` that routes by URL path to stay within the 12-function limit.

---

### 10. Location

- GPS detection via browser geolocation API → reverse geocoded via OpenStreetMap Nominatim (`/api/location/reverse`)
- Manual pincode entry → looked up against Indian city database
- Fallback: nearest city anchor from hardcoded list (Bengaluru, Chennai, Mumbai, Delhi, Hyderabad, Pune, Kolkata)
- Location used for: QCAPI pincode (qcom darkstore availability), lat/lon for all compare calls

---

## Full API Reference

| Method | Endpoint | Service | Description |
|---|---|---|---|
| GET | /api/health | — | Status check: Azure + QCAPI configured? |
| POST | /api/auth/signup | authService | Create account |
| POST | /api/auth/login | authService | Login with mobile |
| GET | /api/auth/me | authService | Verify JWT token |
| POST | /api/intent/analyze | intentService | Parse search query → slots + composed query |
| POST | /api/search/compare | quickCommerceService / groundingService | Live price comparison |
| POST | /api/search/models | modelsService | Dynamic model list for brand+productType |
| POST | /api/search/multimodal | multimodalService | Voice/image → product text |
| POST | /api/chat | chatAgentService | Conversational AI with full context |
| GET | /api/news/search?q= | exaService | News articles with dedup + summarisation |
| GET | /api/product/details?q= | exaService | Product spec enrichment from web |
| POST | /api/health-keeper/evaluate | healthService | AI health score evaluation |
| GET | /api/location/reverse?lat=&lon= | locationService | GPS coords → city + pincode |

---

## LLM Architecture

All LLM calls go through `generateStructuredJson()` in `llmClient.ts`.

```
generateStructuredJson(request)
  → Azure OpenAI (gpt-4o) — primary
  → Returns structured JSON parsed from response
  → extractJsonFromLlmText() handles markdown fences, partial JSON
```

**No Gemini.** Gemini was fully removed. `geminiClient.ts` throws errors if called.

**Where LLM is used:**

| Use | File | Purpose |
|---|---|---|
| Intent parsing | intentService.ts | Parse broken keywords → structured intent |
| Chat agent | chatAgentService.ts | Conversational responses + drill-down/compare triggers |
| Price fallback | groundingService.ts | Estimate prices when QCAPI not configured |
| QCAPI curation | quickCommerceService.ts | Filter accessory junk from ecom results (ecom only) |
| Dynamic models | modelsService.ts | Return current product lineup for brand+type |
| News dedup | exaService.ts | Group same-event articles, write summaries |
| Multimodal | multimodalService.ts | Identify product from image/voice |
| Health eval | healthService.ts | Score daily health check-in |

---

## Caching Strategy

| Cache | Location | Key | TTL | Purpose |
|---|---|---|---|---|
| Comparison results | `useBluffFlow` useRef Map | `query\|vertical\|pincode` | Session | Avoid re-fetching same product |
| Dynamic model tiles | `CategoryDrilldownPanel` module Map | `brand\|productType\|vertical` | Session | Avoid re-fetching on back navigation |
| News articles | `exaService` in-memory Map | query string | 20 min | Avoid re-calling Exa |
| News client cache | `NewsPanel` useRef Map | query string | Session | Instant tab switching |

---

## Data Flow Diagram

```
USER INPUT (strip / tile / chat / image / voice)
         ↓
   useBluffFlow (state machine)
         ↓
   /api/intent/analyze
         ↓ Azure OpenAI
   Intent: vertical, category, brand, slots, composedQuery
         ↓
   /api/search/compare
         ↓
   QuickCommerceAPI (primary)
     → ecom: Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio
     → qcom: BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart
         ↓
   LLM curation (ecom only) — filter accessory junk
         ↓
   ComparisonTable / MultiItemQueuePanel
         ↓
   User opens Agent Bluff chat
         ↓
   /api/chat → Azure OpenAI
     context: active comparison + health eval + reviews + history
         ↓
   autoTriggerCompare → runComparison()
   autoTriggerDrilldown → triggerDrilldownFromChat()
   suggestedQueueItems → loadQueueItems()
   needsExaFallback → getProductDetailsExa()
```

---

## Vertical Coverage

| Vertical | Platforms | Status |
|---|---|---|
| Ecom | Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio | ✅ Live |
| Qcom | BlinkIt, Zepto, Swiggy Instamart, BigBasket, JioMart, DMart | ✅ Live |
| News | Exa.ai (India + Global) | ✅ Live |
| Food | Swiggy, Zomato | 🔧 In progress — web implementation |
| Ride | Uber, Ola, Rapido | 🔧 In progress — web implementation |
| Ticket | BookMyShow, IRCTC | 🔲 Future |
| Media | TBD | 🔲 Future |

---

## Known Issues & Pending Work

1. **OTP SMS not sent** — OTP is only logged to console. Need MSG91 or similar for production.
2. **BluffScore reviews not persisted to MongoDB** — currently in component state only.
3. **Dual auth paths** — Firebase auth is wired in App.tsx but unused. Needs cleanup.
4. **Food/Ride verticals** — implementation decided (see Food & Ride Integration section below). Web-based, no mobile app needed.
5. **Health Keeper** — uses local scoring formula. Full LLM evaluation via `/api/health-keeper/evaluate` exists but the modal currently uses local calculation. Needs wiring.

---

## Food & Ride Integration — Architecture Decision

**Decision:** Web-based implementation. No mobile app required.

**Why web works:** Provider tokens are stored in MongoDB (server-side). Bluff backend proxies all provider API calls. CORS is not an issue because calls go server → provider, not browser → provider.

**Token storage:** MongoDB `users` collection, new fields:
```
providerTokens: {
  swiggy?: { token: string, refreshToken?: string, savedAt: Date },
  zomato?: { token: string, refreshToken?: string, savedAt: Date },
  uber?: { token: string, refreshToken?: string, savedAt: Date },
  ola?: { token: string, refreshToken?: string, savedAt: Date },
  rapido?: { token: string, refreshToken?: string, savedAt: Date },
}
```

**Token rotation:** When a provider API call returns 401/403, Bluff detects token expiry, deletes the expired token from DB, and prompts the user to re-authenticate via OTP. New token is saved and the original request is retried.

**OTP auth flow (same for all providers):**
```
1. User taps "Connect Swiggy" in Bluff
2. User enters their Swiggy-registered mobile number
3. Bluff backend calls Swiggy internal OTP endpoint with that mobile
4. User receives OTP on phone (from Swiggy directly)
5. User enters OTP in Bluff
6. Bluff backend calls Swiggy OTP verify endpoint → receives auth token
7. Token saved to MongoDB against user's Bluff account
8. Bluff can now proxy Swiggy API calls on behalf of user
```

**Food comparison flow:**
```
User searches "Biryani" in Food vertical
  → POST /api/food/compare
    → Load user's Swiggy + Zomato tokens from MongoDB
    → If token missing → return { requiresAuth: ['swiggy'] }
    → Frontend shows "Connect Swiggy" prompt
    → If tokens present → call Swiggy + Zomato internal search APIs
    → Return: restaurant list, menu items, prices, delivery time, delivery fee
  → FoodComparisonPanel renders side-by-side
```

**Ride comparison flow:**
```
User enters pickup + drop in Ride vertical
  → POST /api/ride/compare
    → Load user's Uber + Ola + Rapido tokens from MongoDB
    → Call each provider's fare estimate API
    → Return: ride types, fare estimates, ETA, surge info
  → RideComparisonPanel renders side-by-side
```

**New files to create:**
- `bluff/server/services/foodService.ts` — Swiggy + Zomato proxy
- `bluff/server/services/rideService.ts` — Uber + Ola + Rapido proxy
- `bluff/server/services/providerAuthService.ts` — OTP initiate + verify + token CRUD
- `api/food/index.ts` — /api/food/compare + /api/food/auth (merged, 1 function)
- `api/ride/index.ts` — /api/ride/compare + /api/ride/auth (merged, 1 function)
- `bluff/src/components/food/FoodPanel.tsx`
- `bluff/src/components/ride/RidePanel.tsx`
- `bluff/src/components/auth/ProviderConnectModal.tsx`

**Vercel function count after adding food+ride:** 11 (current) + 2 = **13** — exceeds limit.
Solution: merge `api/health.ts` (status check) into `api/health-keeper/evaluate.ts` to free one slot → back to 12.

**Legal note:** This uses provider internal/private APIs (reverse-engineered from their apps). Risk: provider ToS violation, API changes breaking integration. Start with Swiggy food to validate, then expand.

---

## Planned Upgrades

### Mobile App (React Native / Expo)
Same Express backend. New screens for Search, Drill-down, Comparison, Chat, BluffScore, Health Keeper, Profile. Food and Ride integrations require on-device session storage for Swiggy/Zomato/Uber auth tokens.

### Android Assistant App
Bluff as an Android system assistant (like Gemini/Bixby). Long-press home → full-screen overlay. Two modes: Assistant (voice/text AI) and Normal (full Bluff UI). Uses `VoiceInteractionService`, `ACTION_ASSIST`, `SYSTEM_ALERT_WINDOW`.

### Voice Pipeline
Azure Speech STT → Azure OpenAI → Bluff APIs → Azure Speech TTS.

### APK Distribution
Build with Expo EAS → host APK on Bluff website → user downloads and installs (sideload). No Play Store needed initially.

---

## Key Files Quick Reference

| File | What it does |
|---|---|
| `bluff/server/lib/llmClient.ts` | All LLM calls — `generateStructuredJson()` |
| `bluff/server/services/intentService.ts` | Parse search query into structured intent |
| `bluff/server/services/chatAgentService.ts` | Chat AI — drill-down trigger, Exa fallback, health/review context |
| `bluff/server/services/quickCommerceService.ts` | QCAPI — query cleaning, platform routing, LLM curation (ecom only) |
| `bluff/server/services/modelsService.ts` | Dynamic model list via LLM |
| `bluff/server/services/exaService.ts` | News — incremental fetch, dedup, summarise, image dedup, sort |
| `bluff/server/services/groundingService.ts` | Azure OpenAI price fallback |
| `bluff/src/hooks/useBluffFlow.ts` | Frontend state machine — comparison cache, drill-down, queue |
| `bluff/src/components/chat/BluffChatPanel.tsx` | Chat UI — session persistence, drill-down trigger, scope guardrail |
| `bluff/src/components/drilldown/CategoryDrilldownPanel.tsx` | Tile drill-down — dynamic models, multi-select, model cache |
| `bluff/src/components/results/ComparisonTable.tsx` | Collapsible per-product comparison cards |
| `bluff/src/components/news/NewsPanel.tsx` | News — client cache, full image expand, India/Global/category filters |
| `bluff/src/data/catalogTree.ts` | Hardcoded Vertical → Category → Brand → ProductType catalog |
| `api/auth/index.ts` | Merged auth handler (signup + login + me in one function) |
| `vercel.json` | Serverless function config — 11 functions, all with includeFiles: bluff/** |

---

## Adding New Features — Rules

1. **New API endpoint:** Check function count in `vercel.json`. Must stay ≤ 12. Merge with existing if needed.
2. **New LLM call:** Always use `generateStructuredJson()` from `llmClient.ts`. Never call Azure OpenAI directly.
3. **New comparison source:** Add to `quickCommerceService.ts`. Only use valid QCAPI platform names: `BlinkIt, Zepto, Swiggy, BigBasket, DMart, JioMart, Minutes, Amazon, Nykaa, Myntra, Flipkart, Meesho, Ajio, MyntraNow, Tira, FirstCry`.
4. **New chat capability:** Update `chatAgentService.ts` system prompt + response schema + `ChatAgentResponse` type in `bluff.ts`.
5. **New news category or region:** Update `buildQuery()` in `NewsPanel.tsx` and `searchNewsExa()` logic in `exaService.ts`.
6. **This document:** Update `bluff_details.md` whenever a new feature is added, a flow changes, or a new API/service is introduced. This is the source of truth.
