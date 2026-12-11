# BLUFF Mobile — Android App Architecture

## Core Decision

The BLUFF Android app uses the **same backend, same UI logic, same flows** as the web app — built with React Native (Expo). The only difference: instead of QuickCommerceAPI or provider APIs, it uses Android's **Accessibility Service** to read live prices directly from any app on the user's phone.

One Accessibility Service implementation replaces ALL provider integrations — ecom, qcom, food, ride, ticket, movies, flights.

---

## What Accessibility Service Does

Android's Accessibility Service is an official API (used by screen readers, password managers, price trackers). It reads the rendered content of any app on screen — text, prices, buttons, labels — in real time.

**Declared use case for Play Store:** "Helps users compare prices across shopping, food, and ride apps by reading on-screen content."

Google accepts this. Play Store approved. Legal.

---

## How It Works for Each Category

```
User searches "Samsung Galaxy S25" in BLUFF
  → BLUFF opens Amazon in a controlled overlay/WebView
  → Accessibility Service reads: product title, price, delivery date
  → BLUFF opens Flipkart
  → Reads: product title, price, offers
  → BLUFF opens Myntra, Meesho, Nykaa, Ajio
  → Reads each
  → Returns to BLUFF — shows comparison table
```

Same flow for every category:

| Category | Apps opened | What is read |
|---|---|---|
| Ecom | Amazon, Flipkart, Myntra, Meesho, Nykaa, Ajio | Price, rating, delivery date, offers |
| Qcom | Blinkit, Zepto, Swiggy Instamart, BigBasket, JioMart, DMart | Price, delivery time, availability |
| Food | Swiggy, Zomato | Restaurant name, rating, delivery time, delivery fee, discount |
| Ride | Ola, Uber, Rapido | Ride type, fare estimate, ETA |
| Flights | MakeMyTrip, Goibibo, Ixigo, EaseMyTrip | Airline, fare, duration, stops |
| Buses | RedBus, AbhiBus | Operator, fare, departure time, seat type |
| Movies | BookMyShow, District | Theatre, showtime, seat category, price |
| Events | BookMyShow, Insider.in | Event, venue, ticket category, price |

---

## Tech Stack — Mobile

| Layer | Technology |
|---|---|
| Framework | React Native + Expo |
| Native module | Kotlin (Android) — Accessibility Service bridge |
| Backend | Same Express/Vercel backend as web |
| UI | Same components adapted for React Native |
| State | Same useBluffFlow logic |
| Auth | Same JWT, same MongoDB |
| LLM | Same Azure OpenAI via backend APIs |

---

## Architecture

```
BLUFF Android App
  ├── React Native (Expo) — UI layer
  │     Same screens: Search, Drill-down, Comparison, Chat,
  │                   Food, Ride, Ticket, News, Health, Reviews
  │
  ├── Native Kotlin Module — Accessibility Service
  │     AccessibilityBridge.kt
  │       → registers as Android Accessibility Service
  │       → exposes readScreenContent() to React Native via JSI/Bridge
  │       → opens target app, waits for content to load, reads DOM tree
  │       → returns structured data: {platform, items: [{name, price, ...}]}
  │
  └── Same BLUFF Backend (Vercel)
        → /api/intent/analyze  (LLM parses query)
        → /api/chat            (Agent Bluff)
        → /api/news/search     (Exa news)
        → /api/health-keeper   (Health eval)
        → /api/auth            (Login/signup)
        (No /api/search/compare needed — Accessibility replaces QCAPI)
```

---

## Accessibility Service Flow (Detailed)

```
1. User installs BLUFF APK
2. First launch: BLUFF asks user to enable Accessibility Service
   → Settings → Accessibility → BLUFF → Enable
   (One-time setup, ~10 seconds)

3. User searches "Amul Butter 500g" in BLUFF

4. AccessibilityBridge.kt:
   a. Opens Blinkit app via Intent
   b. Navigates to search (sends text input event)
   c. Waits for results to render (monitors node tree changes)
   d. Reads all AccessibilityNodeInfo nodes matching price/product patterns
   e. Extracts: [{name, price, deliveryTime, imageUrl, deeplink}]
   f. Closes/backgrounds Blinkit
   g. Repeats for Zepto, Swiggy Instamart, BigBasket, JioMart, DMart

5. Returns all results to React Native
6. React Native sends to /api/search/compare (or processes locally)
7. LLM curation pass (same as web — filter junk)
8. ComparisonTable renders — identical to web UI
```

---

## What Changes vs Web

| Feature | Web | Mobile (Accessibility) |
|---|---|---|
| Ecom/Qcom prices | QuickCommerceAPI (paid) | Accessibility Service (free) |
| Food search | Public Swiggy/Zomato web API | Accessibility reads Swiggy/Zomato app |
| Ride fares | LLM estimates | Accessibility reads Ola/Uber/Rapido app |
| Flights/Buses/Movies | Not yet | Accessibility reads MakeMyTrip/RedBus/BookMyShow |
| Address autocomplete | Nominatim | Same + Google Maps SDK |
| Voice search | Azure Speech (planned) | Device microphone via Expo AV |
| Image search | Same multimodal API | Same + camera access |

**Everything else is identical:** same chat, same drill-down tiles, same health keeper, same news, same reviews, same auth, same backend.

---

## Build Steps

### Phase 1 — Expo React Native shell (1-2 weeks)
```
1. npx create-expo-app bluff-mobile --template typescript
2. Copy all bluff/src/components/* → adapt for React Native
   - Replace <div> with <View>, <p> with <Text>, etc.
   - Replace TailwindCSS with StyleSheet or NativeWind
   - Replace <a href> with Linking.openURL()
3. Copy all hooks (useBluffFlow, etc.) — logic is identical
4. Copy all services/api.ts — identical, same backend URLs
5. Test all existing features: search, chat, news, health, reviews
```

### Phase 2 — Accessibility Service native module (1-2 weeks)
```
1. Create android/app/src/main/kotlin/com/bluff/AccessibilityService.kt
   - Extends AccessibilityService
   - Implements onAccessibilityEvent() — fires on screen changes
   - Implements readNodes() — traverses AccessibilityNodeInfo tree
   - Extracts text, prices, labels from node attributes

2. Create AccessibilityBridge.kt (React Native Module)
   - Exposes openAppAndRead(packageName, searchQuery) to JS
   - Returns Promise<{items: [{name, price, ...}]}>

3. Register in AndroidManifest.xml:
   <service android:name=".AccessibilityService"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
     <intent-filter>
       <action android:name="android.accessibilityservice.AccessibilityService"/>
     </intent-filter>
   </service>

4. Add accessibility_service_config.xml:
   - packageNames: com.application.zomato, in.swiggy.android,
                   com.olacabs.customer, com.ubercab, etc.
   - accessibilityEventTypes: typeWindowContentChanged
   - accessibilityFeedbackType: feedbackGeneric
   - canRetrieveWindowContent: true
```

### Phase 3 — Replace QCAPI with Accessibility (1 week)
```
1. Create useAccessibilitySearch() hook
   - Calls AccessibilityBridge.openAppAndRead() for each platform
   - Runs in parallel where possible (background tabs)
   - Returns same ComparisonResponse shape as QCAPI

2. In useBluffFlow.ts:
   - Replace comparePricesApi() call with useAccessibilitySearch()
   - Everything downstream (ComparisonTable, etc.) unchanged

3. Test each platform: Blinkit, Zepto, Swiggy, Amazon, Flipkart, etc.
```

### Phase 4 — Food, Ride, Ticket via Accessibility (1 week)
```
Food:
  - openAppAndRead('in.swiggy.android', 'biryani') → restaurant list
  - openAppAndRead('com.application.zomato', 'biryani') → restaurant list
  - Same FoodPanel UI, same LLM cross-match

Ride:
  - openAppAndRead('com.olacabs.customer', 'from:X to:Y') → fare list
  - openAppAndRead('com.ubercab', 'from:X to:Y') → fare list
  - openAppAndRead('com.rapido.passenger', 'from:X to:Y') → fare list
  - Same RidePanel UI

Ticket:
  - openAppAndRead('com.makemytrip', 'Chennai Delhi 2026-12-20') → flights
  - openAppAndRead('in.redbus.android', 'Chennai Bangalore') → buses
  - openAppAndRead('com.bookmyshow.android', 'movies Chennai') → movies
  - New TicketPanel UI (same tile pattern)
```

### Phase 5 — APK distribution (1 day)
```
1. eas build --platform android --profile preview
2. Upload APK to bluff.verssaia.com/download
3. User visits site on Android → taps Download → installs
4. No Play Store needed initially

Play Store submission (optional later):
- Fill Accessibility Service declaration form
- Justify: "Reads on-screen content to help users compare prices"
- Submit for review
```

---

## Package Names Reference

| App | Android Package |
|---|---|
| Swiggy | in.swiggy.android |
| Zomato | com.application.zomato |
| Blinkit | com.grofers.customerapp |
| Zepto | com.zeptoconsumerapp |
| BigBasket | com.bigbasket.mobileapp |
| JioMart | com.jiomart.android |
| Amazon | in.amazon.mShop.android.shopping |
| Flipkart | com.flipkart.android |
| Myntra | com.myntra.android |
| Meesho | com.meesho.supply |
| Ola | com.olacabs.customer |
| Uber | com.ubercab |
| Rapido | com.rapido.passenger |
| MakeMyTrip | com.makemytrip |
| RedBus | in.redbus.android |
| BookMyShow | com.bookmyshow.android |

---

## Key Advantage Over Web

Web BLUFF pays QuickCommerceAPI per search. Mobile BLUFF with Accessibility Service pays nothing — reads directly from apps the user already has installed. Zero marginal cost per search. Works for every app. Always live prices. No API keys to manage.

---

## Timeline Estimate

| Phase | Work | Time |
|---|---|---|
| React Native shell + all existing features | Port web UI to RN | 2 weeks |
| Accessibility Service native module | Kotlin bridge | 1 week |
| Replace QCAPI with Accessibility | Hook + testing | 1 week |
| Food + Ride + Ticket via Accessibility | 3 new panels | 1 week |
| APK build + distribution | EAS + hosting | 1 day |
| **Total** | | **~5-6 weeks** |
