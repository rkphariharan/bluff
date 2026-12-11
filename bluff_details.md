# BLUFF — Full Product Details & Upgrade Roadmap

## What Bluff Is

An AI-powered consumer intelligence platform that helps users:
- Compare prices across e-commerce, quick-commerce, food delivery, and ride platforms
- Get AI-assisted product recommendations via chat and drill-down tiles
- Read and leave product reviews (BluffScore)
- Track daily habits (water, food, sleep, screen time, commute)
- (Planned) Track mobile app usage at a high level

---

## Current Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite + TailwindCSS 4 |
| Backend | Express.js + TypeScript (tsx) |
| Database | MongoDB Atlas |
| AI/LLM | Google Gemini API (`@google/genai`) + APInex fallback |
| Auth | Custom JWT (30-day sessions) |
| Hosting | Vercel |
| Price Data | QuickCommerceAPI (Blinkit, Zepto, Instamart, Amazon, Flipkart) |
| Price Fallback | Gemini + Google Search Grounding |

---

## Current Features

### 1. Search & Price Comparison
- User types or selects a product
- `useBluffFlow` hook manages the full state machine
- `/api/intent/analyze` → Gemini parses intent, detects category/brand/vertical
- `/api/search/compare` → QuickCommerceAPI (primary) or Gemini grounding (fallback)
- Results shown in `ComparisonTable` with platform offers, prices, variants, ETAs

### 2. Category Drill-Down
- Top-down navigation: Vertical → Category → Brand → Product Type → Model → Variant
- Tile-based UI in `CategoryDrilldownPanel`
- Catalog defined in `catalogTree.ts`

### 3. Multi-Item Queue
- User can compare multiple products at once
- Each item gets its own comparison card
- Missing slots (size, color, etc.) shown as tiles to fill

### 4. Agentic Chat (BluffChatPanel)
- Conversational AI powered by Gemini via `chatAgentService.ts`
- Understands multi-product requests, broken keywords
- Can trigger price comparison directly from chat
- Suggests queue items with missing slot tiles

### 5. Multimodal Search
- Voice search: audio → Gemini → recognized product text
- Image search: photo → Gemini vision → recognized product
- `/api/search/multimodal`

### 6. BluffScore (Reviewer)
- Users leave product reviews
- Other users can view community reviews before buying
- `BluffScoreModal` component

### 7. Health Keeper
- Daily check-in: water, food, sleep, screen time, commute, AC hours
- Gemini evaluates and gives a health score with suggestions
- `/api/health-keeper/evaluate`

### 8. Auth
- Mobile number + OTP flow (OTP logged to console, SMS TODO)
- JWT token, 30-day session
- Stored in localStorage
- Firebase auth also wired in App.tsx (dual path — Google sign-in)

### 9. Location
- GPS detection via browser geolocation
- Manual pincode entry
- Reverse geocode via `/api/location/reverse`

---

## Finalized Upgrades

---

### UPGRADE 1 — Replace APInex with Azure OpenAI

**Decision:** Remove APInex. Use Azure OpenAI as primary LLM. Keep Gemini as secondary/fallback (silent for now, can be re-enabled).

**Why:** Azure OpenAI gives a stable, enterprise-grade API. APInex was a free workaround.

**What changes:**
- `llmClient.ts` — add Azure OpenAI client alongside existing Gemini client
- New env vars: `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT`
- `generateStructuredJson()` — Azure OpenAI becomes primary, Gemini becomes silent fallback
- `groundingService.ts` — stays on Gemini (needs Google Search grounding, Azure can't do this)
- APInex models list and `callApinexChat()` function removed

**Architecture after change:**
```
generateStructuredJson()
  → Azure OpenAI (primary)
  → Gemini (fallback, silent for now)

comparePlatformPrices() (groundingService)
  → Gemini only (Google Search grounding required)
```

**Feasibility:** ✅ Straightforward. Same interface, different API client.

---

### UPGRADE 2 — Mobile App (React Native / Expo)

**Decision:** Build a React Native / Expo mobile frontend using the exact same Express backend.

**Why:** Required for food and ride integrations (need on-device session storage for Swiggy/Zomato/Uber auth tokens).

**What stays the same:**
- Entire Express backend (`server.ts`, all routes, all services)
- MongoDB Atlas database
- All `/api/*` endpoints
- Auth system

**What gets built new:**
- React Native / Expo frontend (separate repo or `bluff/mobile/` folder)
- Same screens: Search, Drill-down, Comparison, Chat, BluffScore, Health Keeper, Profile
- Voice input via `expo-av` or Azure Speech SDK
- Deep-link support for ride/food app handoff

**Food & Ride Integration (Comparify-style):**
- User enters mobile number inside Bluff → Bluff sends OTP request to Swiggy/Zomato/Uber internal auth endpoint
- User enters OTP → provider returns auth token
- Token stored securely on device (not sent to Bluff backend)
- Bluff app uses token to call provider's internal APIs for live prices, menus, cart totals
- After comparison, deep-link opens the selected provider's app

**Important:** This uses provider internal/private APIs (reverse-engineered from their apps). This is what Comparify does. Risks: provider ToS violation, API changes breaking integration, session expiry handling needed.

**New categories enabled by mobile app:**

| Category | Platforms | Method |
|---|---|---|
| Food Delivery | Swiggy, Zomato | OTP auth → internal API |
| Ride Booking | Uber, Ola, Rapido | OTP auth → internal API (Rapido may not need auth) |

**Feasibility:** ✅ Technically possible. Legal risk exists with private APIs. Start with one platform (Swiggy food) to validate.

---

### UPGRADE 3 — Android Assistant App (Not a Traditional Mobile App)

**Decision:** Bluff is NOT a traditional mobile app. It behaves like an Android system assistant — similar to how Gemini, Bixby, or Moto Actions work.

**How it feels to the user:**
- User downloads Bluff APK from the Bluff website
- Installs it (one-time "allow unknown sources" prompt from Android)
- Bluff registers as an **Android Assistant**
- Long press home button / side button → Bluff wakes up as a **full-screen overlay** on top of whatever the user is doing
- Voice or text interface appears — user interacts, gets results, dismisses
- Goes back to what they were doing — no app switching needed

**Two interaction modes inside the overlay:**
- **Assistant mode (default):** Full-screen voice/text AI interface — animated Bluff orb, waveform, live transcript, spoken responses
- **Normal mode:** Full Bluff interface — search bar, tiles, drill-down, comparison table, chat

**"Hey Bluff" wake word:** Possible via always-on mic permission. Battery-heavy. Not in first version — use button trigger first.

**Android APIs used:**
- `VoiceInteractionService` — registers Bluff as system assistant
- `ACTION_ASSIST` intent — triggered by home button long press
- `SYSTEM_ALERT_WINDOW` — draws overlay over other apps
- Requires native Android (Kotlin) code alongside React Native

**Voice pipeline:**
```
User speaks
  → Azure Speech-to-Text (free F0: 5 hrs/month)
  → Azure OpenAI (intent + agent)
  → Bluff backend APIs (search, compare, chat)
  → Azure Text-to-Speech (free F0: 500K chars/month)
  → Bluff speaks back
```

**Feasibility:** ✅ Fully feasible. This is exactly how Gemini and Bixby work on Android.

---

### UPGRADE 4 — Exa.ai Integration

**Decision:** Use Exa for two specific purposes only:
1. **News category** — fetch Indian and global news articles
2. **Product detail backup** — when user wants more details about a product beyond what QuickCommerceAPI returns

**NOT replacing:** QuickCommerceAPI for ecom/qcom price data. Gemini grounding for price fallback.

**New backend service:** `exaService.ts`

```typescript
// Two functions:
searchNewsExa(query, options)       // for News category
getProductDetailsExa(productName)   // for deep product info
```

**New API endpoint:** `/api/news/search` → calls Exa news search

**Exa pricing:** $10 free credits/month on signup. Lite search $4/1000 requests.

**News category UI:** New vertical tile "News" in the app. User searches → Exa returns articles → displayed as news cards with title, source, date, summary.

**Product detail backup:** When user taps "More Details" on a comparison result → Exa fetches specs, reviews, expert opinions from across the web.

**Feasibility:** ✅ Easy to add. Exa has a clean REST API. Low effort, high value for news.

---

## Full Category Coverage (After All Upgrades)

| Category | Vertical ID | Data Source | Auth Required | Status |
|---|---|---|---|---|
| E-commerce | `ecom` | QuickCommerceAPI (Amazon, Flipkart, Myntra, Meesho) | No | ✅ Live |
| Quick Commerce | `qcom` | QuickCommerceAPI (Blinkit, Zepto, Instamart, BigBasket, JioMart) | No | ✅ Live |
| Food Delivery | `food` | Swiggy + Zomato internal APIs | Yes (OTP) | 🔲 Mobile app needed |
| Ride Booking | `ride` | Uber + Ola + Rapido internal APIs | Yes (OTP, Rapido maybe no) | 🔲 Mobile app needed |
| News | `news` | Exa.ai search API | No | 🔲 Exa integration needed |
| Ticket Booking | `ticket` | BookMyShow, IRCTC (TBD) | TBD | 🔲 Future |
| Media | `media` | TBD | TBD | 🔲 Future |

---

## Architecture After All Upgrades

```
BLUFF MOBILE APP (React Native / Expo)
  ↓
  Normal Mode: Search tiles, drill-down, comparison table
  Assistant Mode: Voice/text AI interface (Siri-like)
  ↓
  Azure Speech STT/TTS (voice pipeline)

BLUFF BACKEND (Express.js on Vercel / AWS)
  ↓
  /api/intent/analyze      → Azure OpenAI (primary) → Gemini (fallback)
  /api/search/compare      → QuickCommerceAPI → Gemini grounding fallback
  /api/chat                → Azure OpenAI
  /api/food/compare        → Swiggy + Zomato internal APIs (user token on device)
  /api/ride/compare        → Uber + Ola + Rapido internal APIs (user token on device)
  /api/news/search         → Exa.ai
  /api/search/multimodal   → Gemini vision
  /api/health-keeper/...   → Azure OpenAI
  /api/auth/*              → MongoDB Atlas (JWT)
  /api/location/reverse    → OpenStreetMap Nominatim

DATA SOURCES
  QuickCommerceAPI    → ecom + qcom live prices
  Gemini Grounding    → ecom + qcom fallback (Google Search)
  Exa.ai              → news + product detail enrichment
  Swiggy internal     → food prices, menus, cart totals (mobile only)
  Zomato internal     → food prices, menus, cart totals (mobile only)
  Uber internal       → ride fare estimates (mobile only)
  Ola internal        → ride fare estimates (mobile only)
  Rapido internal     → ride fare estimates (mobile only)

DATABASE
  MongoDB Atlas
    users, chat_sessions, chat_messages
    health_logs, reviews, user_interactions
    search_history, unstructured_data
```

---

## Implementation Priority Order

| Priority | Task | Effort | Impact |
|---|---|---|---|
| 1 | Replace APInex with Azure OpenAI in `llmClient.ts` | Low | Stable LLM |
| 2 | Mature & fine-tune agents (chat, intent, comparison) | Medium | Better AI quality |
| 3 | Add Exa news service + `/api/news/search` endpoint | Low | New category |
| 4 | Build React Native / Expo mobile frontend | High | Food + Ride unlock |
| 5 | Add Android Assistant overlay + `VoiceInteractionService` | Medium | Assistant UX |
| 6 | Add Azure Speech voice pipeline | Medium | Voice interaction |
| 7 | Integrate Swiggy food (OTP auth + internal API) | High | Food category |
| 8 | Integrate Uber/Ola/Rapido ride (OTP auth + internal API) | High | Ride category |
| 9 | APK hosted on Bluff website for download | Low | Distribution |
| 10 | Play Store submission (optional, later) | Medium | Wider reach |

---

## APK Distribution Flow

```
1. Build with Expo EAS
   → npm install -g eas-cli
   → eas build --platform android --profile preview
   → Expo cloud builds the .apk file

2. Host APK on Bluff website
   → Upload .apk to your server / S3 / Vercel
   → Add a download button on bluff website

3. User installs
   → User visits Bluff website on Android
   → Taps Download Bluff
   → Android prompts: "Allow install from unknown sources" → Allow (one-time)
   → APK installs like any app

4. User registers
   → Opens Bluff
   → Enters mobile number → OTP → registered
   → Ready to use

5. Updates
   → Upload new APK to website
   → App can check version on launch and prompt user to re-download
   → No Play Store review delay
```

**Tool needed:** `eas-cli` (Expo Application Services) — free tier available.

---

## Environment Variables (Current + New)

```env
# Existing
MONGODB_URI=
GEMINI_API_KEY=                    # keep, used for grounding
QUICKCOMMERCE_API_KEY=
BLUFF_SESSION_SECRET=

# Remove
APINEX_API_KEY=                    # being replaced

# Add
AZURE_OPENAI_ENDPOINT=             # e.g. https://your-resource.openai.azure.com
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_DEPLOYMENT=           # e.g. gpt-4o
AZURE_SPEECH_KEY=                  # for voice pipeline (mobile)
AZURE_SPEECH_REGION=               # e.g. eastus
EXA_API_KEY=                       # for news + product detail
```

---

## Key Files Reference

| File | Purpose |
|---|---|
| `server.ts` | Express server entry, MongoDB init |
| `bluff/server/routes/bluffRoutes.ts` | All API endpoints |
| `bluff/server/lib/llmClient.ts` | LLM abstraction (APInex → Azure OpenAI) |
| `bluff/server/lib/geminiClient.ts` | Gemini client (keep for grounding) |
| `bluff/server/services/chatAgentService.ts` | AI chat agent |
| `bluff/server/services/groundingService.ts` | Gemini grounding price search |
| `bluff/server/services/quickCommerceService.ts` | QuickCommerceAPI integration |
| `bluff/server/services/intentService.ts` | Search intent analysis |
| `bluff/server/services/authService.ts` | JWT auth, signup/login |
| `bluff/server/services/mongoService.ts` | MongoDB operations |
| `bluff/server/services/multimodalService.ts` | Voice + image search |
| `bluff/server/services/healthService.ts` | Health Keeper evaluation |
| `bluff/src/hooks/useBluffFlow.ts` | Frontend state machine |
| `bluff/src/services/api.ts` | Frontend API calls (stubs need implementing) |
| `bluff/src/types/bluff.ts` | All TypeScript types |
| `bluff/src/App.tsx` | Root component, auth state, modal orchestration |

---

## Known Issues to Fix

1. `bluff/src/services/api.ts` — `reverseGeocodeApi`, `analyzeIntentApi`, `comparePricesApi`, `sendBluffChatApi`, `multimodalSearchApi`, `evaluateHealthKeeperApi` are all stubs throwing "Not implemented yet". These need to be implemented for the web app to work end-to-end.

2. Auth has no actual OTP SMS sending — OTP is only logged to console. Need MSG91 or similar SMS gateway for production.

3. Dual auth paths (Firebase + custom JWT) in `App.tsx` — needs cleanup once mobile app is decided as primary.

4. `api.ts` stubs mean the web frontend currently only works for auth (signup/login). All search/compare/chat calls will throw errors.
