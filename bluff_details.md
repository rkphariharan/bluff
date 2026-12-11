# BLUFF — Product Source of Truth

> Anyone reading this document should fully understand what BLUFF is, how it works end-to-end, the complete architecture, every feature, every flow, and every rule for building on top of it.

---

## What BLUFF Is

BLUFF is an AI-powered consumer intelligence platform built for the Indian market. The core problem it solves: Indian consumers have to open 10+ apps to find the best deal. BLUFF brings all of that into one place.

**What users can do:**
- Compare prices for any product across all major Indian e-commerce and quick-commerce platforms in real time
- Navigate products through guided drill-down tiles (no typing needed)
- Get AI-assisted product recommendations and spec comparisons via conversational chat
- Compare multiple products side-by-side (cross-product mode)
- Compare food delivery prices across Swiggy and Zomato
- Compare ride fares across Ola, Uber, and Rapido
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
| Primary LLM | Azure OpenAI gpt-4o |
| Live Price Data | QuickCommerceAPI (primary) |
| Price Fallback | Azure OpenAI knowledge-based estimates |
| News + Product Details | Exa.ai neural search |
| Auth | Custom JWT (HMAC-SHA256, 30-day sessions) |
| Hosting | Vercel Hobby plan (max 12 functions) |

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

## Vercel Function Limit — CRITICAL

Vercel Hobby plan: **max 12 serverless functions**. Current count: **12** (at limit).

| # | File | Routes |
|---|---|---|
| 1 | api/auth/index.ts | POST /api/auth/signup, POST /api/auth/login, GET /api/auth/me |
| 2 | api/chat/index.ts | POST /api/chat |
| 3 | api/intent/analyze.ts | POST /api/intent/analyze |
| 4 | api/search/compare.ts | POST /api/search/compare |
| 5 | api/search/multimodal.ts | POST /api/search/multimodal |
| 6 | api/search/models.ts | POST /api/search/models |
| 7 | api/news/search.ts | GET /api/news/search |
| 8 | api/health-keeper/evaluate.ts | POST /api/health-keeper/evaluate + GET /api/health |
| 9 | api/location/reverse.ts | GET /api/location/reverse |
| 10 | api/product/details.ts | GET /api/product/details |
| 11 | api/food/index.ts | /api/food/status, /api/food/auth/*, /api/food/compare |
| 12 | api/ride/index.ts | /api/ride/status, /api/ride/auth/*, /api/ride/address, /api/ride/compare |

**Rule:** Never exceed 12. Any new endpoint must merge with an existing function. Next: to add Ticket, merge api/product/details.ts into api/news/search.ts (both use Exa, both GET).

---

## Vertical Coverage

| Vertical | Platforms | Data Source | Status |
|---|---|---|---|
| Ecom | Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio | QuickCommerceAPI | Live |
| Qcom | BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart | QuickCommerceAPI | Live |
| News | India + Global, 7 categories | Exa.ai | Live |
| Food | Swiggy, Zomato | Provider internal APIs (OTP auth, token in MongoDB) | Live |
| Ride | Ola, Uber, Rapido | Provider internal APIs (OTP auth, token in MongoDB) | Live |
| Ticket | Flights, Buses, Movies, Events | TBD (same OTP strategy) | Next |
| Media | Removed | — | Removed |

---

## Project Structure

```
/
├── server.ts                          # Express entry — local dev only
├── src/main.tsx                       # React root mount
├── src/index.css                      # TailwindCSS v4 + dark neon theme
├── api/                               # Vercel serverless functions
│   ├── auth/index.ts                  # signup + login + me
│   ├── chat/index.ts                  # POST /api/chat
│   ├── intent/analyze.ts              # POST /api/intent/analyze
│   ├── search/compare.ts              # POST /api/search/compare
│   ├── search/multimodal.ts           # POST /api/search/multimodal
│   ├── search/models.ts               # POST /api/search/models
│   ├── news/search.ts                 # GET /api/news/search
│   ├── product/details.ts             # GET /api/product/details
│   ├── health-keeper/evaluate.ts      # POST /api/health-keeper/evaluate + GET /api/health
│   ├── location/reverse.ts            # GET /api/location/reverse
│   ├── food/index.ts                  # All food endpoints
│   └── ride/index.ts                  # All ride endpoints
└── bluff/
    ├── server/
    │   ├── lib/llmClient.ts           # Azure OpenAI — generateStructuredJson()
    │   ├── routes/bluffRoutes.ts      # Express routes (local dev)
    │   └── services/
    │       ├── intentService.ts
    │       ├── chatAgentService.ts
    │       ├── quickCommerceService.ts
    │       ├── groundingService.ts
    │       ├── modelsService.ts
    │       ├── exaService.ts
    │       ├── multimodalService.ts
    │       ├── healthService.ts
    │       ├── authService.ts
    │       ├── mongoService.ts
    │       ├── locationService.ts
    │       ├── providerAuthService.ts  # Swiggy + Zomato OTP
    │       ├── foodService.ts          # Food search + LLM cross-match
    │       ├── rideAuthService.ts      # Ola + Uber + Rapido OTP
    │       └── rideService.ts          # Ride fare compare + address search
    └── src/
        ├── App.tsx
        ├── types/bluff.ts
        ├── data/catalogTree.ts
        ├── hooks/useBluffFlow.ts
        ├── services/api.ts
        └── components/
            ├── search/SearchHeroCard.tsx
            ├── drilldown/CategoryDrilldownPanel.tsx
            ├── drilldown/MultiItemQueuePanel.tsx
            ├── results/ComparisonTable.tsx
            ├── chat/BluffChatPanel.tsx
            ├── news/NewsPanel.tsx
            ├── food/FoodPanel.tsx
            ├── ride/RidePanel.tsx
            ├── health/HealthKeeperModal.tsx
            ├── reviewer/BluffScoreModal.tsx
            ├── auth/ProfileModal.tsx
            └── layout/TopHeader.tsx
```

---

## Food Integration

### Flow
```
User taps Food tab
  -> FoodPanel opens
  -> Auto-sends OTP to user's Bluff mobile (+91 XXXXXXXXXX) via Swiggy
  -> User enters Swiggy OTP -> token saved to MongoDB
  -> Auto-sends OTP via Zomato
  -> User enters Zomato OTP -> token saved to MongoDB
  -> User picks: Veg / Non-Veg / Both
  -> User picks cuisine tile (Biryani, Pizza, Burger, Chinese, South Indian...)
  -> POST /api/food/compare
     -> Swiggy search API (using stored token)
     -> Zomato search API (using stored token)
     -> LLM cross-match: filter irrelevant results, identify same restaurant on both platforms
  -> Results: restaurants grouped by name, per-platform comparison (delivery time, fee, discount)
```

### Key points
- **No mobile input** — uses the user's Bluff-registered mobile automatically
- **Sequential OTP** — Swiggy first, then Zomato, one at a time
- **Token expiry** — if 401/403, token deleted from DB, user prompted to reconnect
- **LLM cross-match** — Azure OpenAI verifies restaurant names match across platforms and filters irrelevant results
- **MongoDB schema** — `users.providerTokens.swiggy`, `users.providerTokens.zomato`

### Files
- `bluff/server/services/providerAuthService.ts` — OTP initiate/verify for Swiggy + Zomato
- `bluff/server/services/foodService.ts` — search proxy + LLM cross-match
- `api/food/index.ts` — all food API endpoints
- `bluff/src/components/food/FoodPanel.tsx` — UI

---

## Ride Integration

### Flow
```
User taps Ride tab
  -> RidePanel opens
  -> Auto-sends OTP to user's Bluff mobile via Ola
  -> User enters Ola OTP -> token saved
  -> Auto-sends OTP via Uber
  -> User enters Uber OTP -> token saved
  -> Auto-sends OTP via Rapido
  -> User enters Rapido OTP -> token saved
  -> User types pickup address (autocomplete via Nominatim)
  -> User types drop address (autocomplete via Nominatim)
  -> POST /api/ride/compare
     -> Ola fare estimate API
     -> Uber fare estimate API
     -> Rapido fare estimate API
     -> If no tokens: LLM estimates fares from training knowledge
  -> Results: all ride types sorted by fare, best deal highlighted
```

### Key points
- **No mobile input** — uses Bluff profile mobile
- **Sequential OTP** — Ola, then Uber, then Rapido, one at a time. Skip any provider.
- **Address autocomplete** — Nominatim (OpenStreetMap) with 400ms debounce
- **LLM fallback** — if no tokens connected, Azure OpenAI estimates fares based on distance
- **Haversine distance** — calculated server-side from coordinates
- **MongoDB schema** — `users.rideTokens.ola`, `users.rideTokens.uber`, `users.rideTokens.rapido`

### Chat integration
- "how long from Mylapore to Guindy" — LLM answers with distance/time/cost estimate + Exa traffic news
- "book a cab from X to Y" — sets `autoTriggerRide: true` with `rideFrom`, `rideTo` — opens RidePanel pre-filled

### Files
- `bluff/server/services/rideAuthService.ts` — OTP for Ola + Uber + Rapido
- `bluff/server/services/rideService.ts` — fare compare + address search + LLM fallback
- `api/ride/index.ts` — all ride API endpoints
- `bluff/src/components/ride/RidePanel.tsx` — UI

---

## Chat Agent — Full Scope

Agent Bluff answers ALL of these:
- Product specs, features, comparisons (uses LLM training knowledge)
- Price estimates and value-for-money opinions
- Food: nutrition facts, recipes, calories, ingredients
- Ride: distance, time, cost estimates, traffic info (via Exa)
- Health Keeper results and follow-up questions
- Product reviews (from BluffScore data)
- News queries (fetches from Exa and shows article cards in chat)
- Greetings

Agent Bluff denies: coding, math, politics, weather, jokes, general trivia, medical advice unrelated to products.

### Chat triggers
| Trigger | What happens |
|---|---|
| `autoTriggerDrilldown` | Chat minimizes, drill-down tiles load at brand+productType level |
| `autoTriggerCompare` | Chat closes, comparison table loads |
| `autoTriggerFood` | Chat closes, FoodPanel opens |
| `autoTriggerRide` | Chat closes, RidePanel opens with pre-filled from/to |
| `suggestedQueueItems` | Chat closes, multi-item queue panel loads |
| `newsQuery` | Exa fetches articles, shown as cards in chat bubble |
| `needsExaFallback` | Exa fetches product specs, appended to reply |

### Context sent with every message
- Last 10 conversation turns
- Active comparison table (ALL platform prices, ETAs, offers)
- Last Health Keeper evaluation
- Recent BluffScore reviews
- User name, city, pincode

### Session persistence
- Active session saved to `localStorage` on every message
- Restores on reopen — user never loses their conversation
- Up to 25 sessions in History tab

---

## Ecom + Qcom Search Flow

```
User input (strip / tile / chat / image / voice)
  -> useBluffFlow state machine
  -> POST /api/intent/analyze -> Azure OpenAI
     Returns: vertical, category, brand, missingSlots, composedQuery
  -> If slots missing: show slot tiles
  -> POST /api/search/compare
     -> QuickCommerceAPI
        ecom: Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio
        qcom: BlinkIt, Zepto, Swiggy, BigBasket, JioMart, DMart
     -> LLM curation (ecom only): filter accessory junk
     -> Fallback: Azure OpenAI estimates if QCAPI not configured
  -> ComparisonTable renders
```

### Key behaviours
- **Ecom query cleaning**: strips verbose RAM/storage specs before sending to QCAPI
- **Qcom — no LLM curation**: grocery items have no accessory junk problem
- **Comparison cache**: `useRef` Map keyed by `query|vertical|pincode` — no re-fetch for same product in session
- **Model cache**: module-level Map in CategoryDrilldownPanel — no re-fetch on back navigation

---

## Drill-Down Tiles

```
Vertical tab -> Category -> Brand -> Product Type
  -> Dynamic model tiles (POST /api/search/models -> Azure OpenAI)
  -> Variant tiles
  -> Auto-compare
```

- Hardcoded: Vertical -> Category -> Brand -> Product Type (catalogTree.ts)
- Dynamic: Model list fetched from LLM on demand, cached per brand+productType+vertical
- Chat drill-down: LLM sets `drilldownBrand` + `drilldownProductType` -> tiles load at correct level

---

## News Panel

- India / Global toggle + 7 category pills
- Exa neural search with 24h window (fallback to 48h if < 6 results)
- India: excludes roundup-heavy domains (indianexpress, thehindu, hindustantimes, timesofindia)
- Azure OpenAI deduplicates same-event articles, writes 2-sentence summaries
- Sorted latest-first, images deduplicated
- Pagination: 5 per page with prev/next arrows
- Client-side cache: instant tab switching, no re-fetch
- Auto-refresh every 20 minutes

---

## Auth

- Mobile number + JWT (no OTP SMS yet — logged to console)
- All 3 auth endpoints in one Vercel function (api/auth/index.ts) routing by URL path
- 30-day JWT sessions stored in localStorage

---

## MongoDB Collections

```
users              - id, name, email, mobile, provider, providerTokens{}, rideTokens{}
chat_sessions      - id, user_id, title, updated_at
chat_messages      - id, session_id, role, text, metadata
health_logs        - user_id, scores, suggestions
reviews            - user_id, product_name, rating, review_text
user_interactions  - user_id, type, query, vertical
search_history     - user_id, query, vertical
unstructured_data  - user_id, data_type, content, tags
```

---

## Ticket Vertical — Planned

Same OTP strategy as Food and Ride.

| Category | Apps | OTP Auth | Notes |
|---|---|---|---|
| Flights | MakeMyTrip, Goibibo, EaseMyTrip, Ixigo | Yes | MMT+Goibibo same group |
| Buses | RedBus, AbhiBus, Ixigo Bus | Yes | RedBus cleanest API |
| Movies | BookMyShow, District (Zomato) | Yes | One token covers movies+events |
| Concerts/Events | BookMyShow, Insider.in | Yes | Same BookMyShow token |
| Trains | Skipped | — | IRCTC too hard, use RailYatri later |

**Vercel plan:** Merge api/product/details.ts into api/news/search.ts to free one slot, then add api/ticket/index.ts.

---

## Known Issues

1. OTP SMS not sent — logged to console only. Need MSG91.
2. BluffScore reviews not in MongoDB — component state only.
3. Firebase auth wired but unused in App.tsx — needs cleanup.
4. Health Keeper modal uses local scoring — full LLM eval endpoint exists but not wired to modal.
5. Food/Ride provider APIs are reverse-engineered internal APIs — ToS risk, may break on app updates.

---

## Rules for Building on BLUFF

1. **New API endpoint:** Check vercel.json. Must stay <= 12. Merge with existing if needed.
2. **New LLM call:** Always use `generateStructuredJson()` from `llmClient.ts`.
3. **New QCAPI platform:** Only valid names: `BlinkIt, Zepto, Swiggy, BigBasket, DMart, JioMart, Minutes, Amazon, Nykaa, Myntra, Flipkart, Meesho, Ajio, MyntraNow, Tira, FirstCry`. Croma and RelianceDigital are NOT valid for search.
4. **New chat capability:** Update system prompt + response schema in `chatAgentService.ts` + `ChatAgentResponse` type in `bluff.ts`.
5. **New provider (food/ride/ticket):** Follow the pattern: OTP service -> search service -> api/[vertical]/index.ts -> Panel component. Use profile mobile, sequential OTP, token in MongoDB.
6. **No Media tab:** Removed. Do not add back.
7. **This document:** Update whenever a feature is added, a flow changes, or a new service is introduced.

---

## Key Files Quick Reference

| File | What it does |
|---|---|
| `bluff/server/lib/llmClient.ts` | All LLM calls |
| `bluff/server/services/intentService.ts` | Parse search query |
| `bluff/server/services/chatAgentService.ts` | Chat AI — all triggers, Exa fallback, food/ride/health context |
| `bluff/server/services/quickCommerceService.ts` | QCAPI — query cleaning, curation |
| `bluff/server/services/modelsService.ts` | Dynamic model list via LLM |
| `bluff/server/services/exaService.ts` | News — incremental fetch, dedup, sort |
| `bluff/server/services/providerAuthService.ts` | Swiggy + Zomato OTP |
| `bluff/server/services/foodService.ts` | Food search + LLM cross-match |
| `bluff/server/services/rideAuthService.ts` | Ola + Uber + Rapido OTP |
| `bluff/server/services/rideService.ts` | Ride fare compare + address autocomplete |
| `bluff/src/hooks/useBluffFlow.ts` | Frontend state machine + comparison cache |
| `bluff/src/components/chat/BluffChatPanel.tsx` | Chat UI — session persistence, all triggers |
| `bluff/src/components/food/FoodPanel.tsx` | Food — sequential OTP, veg/cuisine/results |
| `bluff/src/components/ride/RidePanel.tsx` | Ride — sequential OTP, address autocomplete, fares |
| `bluff/src/components/news/NewsPanel.tsx` | News — pagination, client cache |
| `bluff/src/data/catalogTree.ts` | Vertical/Category/Brand/ProductType catalog |
| `bluff/src/App.tsx` | Root — all panels, state wiring |
| `api/auth/index.ts` | Merged auth (signup + login + me) |
| `api/food/index.ts` | All food endpoints |
| `api/ride/index.ts` | All ride endpoints |
| `vercel.json` | 12 serverless functions |
