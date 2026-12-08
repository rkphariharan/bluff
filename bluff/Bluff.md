# BLUFF — Product & Technical Architecture Blueprint

> **Tagline:** One search. Best deal. Across every app.  
> **Company:** verssaIA (Chennai)  
> **Target Stack:** Google Cloud Run · Gemini API (`@google/genai`) · Google Search Grounding · React + Vite + TypeScript · Express

---

## 1. Product Scope (Phase 1 Web MVP)

BLUFF is an AI intent orchestration and transparent price-comparison web application. Instead of forcing users to switch between 10+ shopping apps or type rigid exact product names, BLUFF combines **guided category drill-down** with **LLM keyword completion** and **compliant public web price lookup**.

### Active Verticals (Phase 1)
1. **Ecom** — Amazon, Flipkart, Meesho, Myntra, Croma, Reliance Digital
2. **Qcom** — Blinkit, Zepto, Swiggy Instamart, BigBasket, JioMart

### Coming-Soon / Placeholder Verticals (Visible in UI Tabs)
- **Food** (Swiggy, Zomato — future ONDC / partner integration)
- **Ride-Hailing** (Uber, Ola, Rapido — future ONDC / mobility integration)
- **Ticket** (BookMyShow, Flights, Trains, Buses)
- **News** & **Media** (future expansion tabs)

---

## 2. Core User Flow & Connected Search Architecture

### A. Unified Search Strip + Category Tab Navigation
The search strip and the category drill-down below it are **bidirectionally connected**:
1. **Top Bar:** BLUFF geometric neon-green logo + wordmark on left, User Profile button on right.
2. **Primary Search Card:**
   - Heading: **Compare Prices Across Platforms**
   - Search Strip: Broken/partial keyword input (`"galaxy s25"`, `"milk"`, `"cotton dress"`), voice/image search triggers, and **Bluff** action button.
   - Vertical Tabs: `Ecom` | `Qcom` | `Food` | `Ride-Hailing` | `Ticket` | `News` | `Media`.
3. **Expandable Drill-Down Panel (Below Search Card):**
   - Tapping **Ecom** or **Qcom** expands the category grid directly below (`Electronics`, `Apparels`, `Home & Kitchen`, etc. for Ecom; `Dairy & Bakery`, `Fruits & Vegetables`, `Staples & Grocery`, etc. for Qcom).
   - Drilling down updates **Back / Reset** controls and syncs selected tokens (`Electronics → Samsung`) with the search strip.
   - **Half-Tab + Half-Search Flow:** If a user picks `Ecom → Electronics → Samsung` in the tabs and types `"s25 ultra"` in the search strip (or vice versa), both combine into one unified intent state.

### B. LLM Keyword Completion & Dynamic Slot-Filling (with Skip)
Users rarely type full product SKUs. They type broken keywords like `"galaxy s25"` or `"milk"`:
1. **Classify & Normalize:** Server-side Gemini (`gemini-4-hydrogen` with structured JSON schema) normalizes `"galaxy s25"` → **Brand:** `Samsung`, **Model:** `Galaxy S25`, **Vertical:** `Ecom`, **Category:** `Electronics`.
2. **Detect Missing Attributes:** Gemini identifies only the missing decision fields relevant to that product:
   - *Smartphone* → Storage (`128GB`, `256GB`, `512GB`), Color (`Navy`, `Silver Shadow`, `Icy Blue`)
   - *Milk (Qcom)* → Brand (`Amul`, `Nandini`, `Aavin`), Type (`Full Cream`, `Toned`), Pack Size (`500ml`, `1L`)
   - *Apparel / Dress* → Size (`S`, `M`, `L`, `XL`), Fabric/Color
3. **Skip / Show Best Matches:** Every slot-filling step includes a **Skip** option. If skipped, Gemini fills the closest popular defaults or performs a broader comparison without blocking the user.

### C. Compliant Data Retrieval (No Unauthorized Scraping)
- **Google Search Grounding (`googleSearch` tool via `@google/genai`):** Queries publicly indexed Indian product pages for E-commerce and Quick Commerce listed prices, pack sizes, ratings, and offers.
- **Zero Private Data Access:** Reads only public, Google-indexed storefront listings and always preserves grounded source URLs (`groundingChunks`) so users tap any row to open the merchant page directly.
- **API Billing Note:** Search Grounding requires a Gemini API key linked to a Google Cloud Billing project (paid tier gives **5,000 free search queries/month**, covered by GCP free trial or Google for Startups Cloud credits).

---

## 3. Project Folder Structure

All BLUFF application modules live inside `/bluff/`, while root `/` holds only the runtime/build entry points (`package.json`, `index.html`, `server.ts`, `src/main.tsx`, `src/index.css`).

```text
/
├── index.html                        # Root HTML entry point
├── metadata.json                     # App metadata
├── package.json                      # Dependencies & scripts
├── server.ts                         # Root Express + Vite runner
├── src/
│   ├── main.tsx                      # Root React mount -> bluff/src/App.tsx
│   └── index.css                     # Tailwind CSS v4 & dark-neon theme tokens
└── bluff/
    ├── Bluff.md                      # Finalized product & architecture blueprint
    ├── server/
    │   ├── lib/
    │   │   └── geminiClient.ts       # Shared server-side @google/genai client
    │   ├── routes/
    │   │   └── bluffRoutes.ts        # /api/health, /api/intent/analyze, /api/search/compare
    │   └── services/
    │       ├── intentService.ts      # Broken-keyword normalization & slot generator
    │       └── groundingService.ts   # Google Search Grounding price comparison
    └── src/
        ├── App.tsx                   # Root BLUFF application shell
        ├── types/
        │   └── bluff.ts              # Shared TypeScript domain types
        ├── data/
        │   └── catalogTree.ts        # Ecom, Qcom & placeholder vertical taxonomies
        ├── services/
        │   └── api.ts                # Typed client wrappers for /api routes
        ├── hooks/
        │   └── useBluffFlow.ts       # Connected Search Strip + Drill-Down + AI Slot state
        └── components/
            ├── layout/
            │   └── TopHeader.tsx     # BLUFF brand mark + Profile button
            ├── search/
            │   └── SearchHeroCard.tsx # Search bar, Bluff CTA & vertical tabs
            ├── drilldown/
            │   └── CategoryDrilldownPanel.tsx # Expandable category, brand & AI slot tiles
            ├── results/
            │   └── ComparisonTable.tsx # Multi-platform comparison & grounded links
            └── auth/
                └── ProfileModal.tsx  # Soft login / user profile modal
```
