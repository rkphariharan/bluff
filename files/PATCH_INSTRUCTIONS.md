# Bluff — Patch Instructions

Apply these file changes to your local repo, then run the app.

---

## Files to REPLACE (copy over existing)

| File | What changed |
|------|-------------|
| `frontend/app/page.tsx` | Refactored: no auth gate on search, demo quick-launch pills, hero section, cleaner structure |
| `frontend/app/api/mock/search/route.ts` | Expanded catalog (24 items), keyword matching boost, price jitter per query |
| `frontend/components/ComparisonTable.tsx` | Added Savings column, best-pick highlight (✦), locked Add button for guests |
| `frontend/components/SearchBar.tsx` | Enter-key submit, emoji category labels, loading spinner, better placeholder |
| `frontend/package.json` | Next.js bumped to 15.3.1 (fixes CVE) |
| `backend/app/services/recommendation.py` | Expanded catalog (24 items), keyword boost, price jitter, richer reasons |

## Files to ADD (new files)

| File | What it does |
|------|-------------|
| `frontend/lib/useCart.ts` | Custom hook: all cart state + localStorage sync extracted from page.tsx |
| `frontend/lib/useSearch.ts` | Custom hook: search logic, category detection, multi-item split |
| `frontend/components/WhyBluff.tsx` | "Bluff Pick" banner showing savings %, ETA, rating, AI reason |

---

## Run steps

### Frontend
```bash
cd frontend
npm install          # picks up Next.js 15.3.1
npm run dev
```
Open http://localhost:3000

### Backend (unchanged structure, just updated recommendation.py)
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

---

## What you'll see now

1. **No auth wall** — search works immediately, results show without login
2. **Demo pills** — click "📱 iPhone 15", "🍕 Pizza delivery" etc. to instantly see results  
3. **"Bluff Pick" banner** — shows why the top result was chosen (savings, ETA, rating)
4. **Savings column** — green % off shown in comparison table
5. **Best provider marked ✦** — visually clear top pick
6. **Keyword matching** — "pizza" boosts food-relevant apps; "ipl" boosts BookMyShow
7. **Price jitter** — prices vary slightly per query (simulate live data feel)  
8. **Enter key submits** — quality of life fix
9. **?q=pizza&cat=food** URL params — shareable demo links for YC submission video

## Demo URL for YC video
```
http://localhost:3000?q=pizza&cat=food
http://localhost:3000?q=iPhone+15&cat=ecom
http://localhost:3000?q=movie+tickets&cat=ticket
```
