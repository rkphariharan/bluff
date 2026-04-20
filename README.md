# Bluff Demo (YC S2026)

This folder contains a full-stack **Bluff** demo based on your product deck:
- **Frontend:** Next.js (Vercel-ready)
- **Backend:** FastAPI (local/cloud deploy ready)
- **Core demo flow:** multimodal search → AI ranking → real-time comparison cards/table → one-click redirect

## Project structure

- `frontend/` Next.js UI/UX demo and mock API fallback
- `backend/` FastAPI service exposing `/search` and `/health`

## Quick start (frontend only for Vercel demo)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

> If `NEXT_PUBLIC_API_BASE_URL` is empty, frontend uses built-in mock API at `/api/mock/search`.

## Full stack local run

### 1) Run backend

```bash
cd backend
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m pip install -r requirements.txt
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m uvicorn app.main:app --reload --port 8000
```

### 2) Run frontend against backend

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Then:

```bash
cd frontend
npm install
npm run dev
```

## Vercel deployment (recommended demo path)

1. Push `bluff/frontend` to GitHub.
2. Import the repo/project in Vercel.
3. Set root directory to `bluff/frontend`.
4. Build command: `npm run build`
5. Output: default Next.js output
6. Optional env var: `NEXT_PUBLIC_API_BASE_URL` (if your FastAPI backend is deployed separately).

## Backend cloud deploy options

- Render / Railway / Fly.io for FastAPI
- Keep CORS enabled for Vercel domain
- Point Vercel env var `NEXT_PUBLIC_API_BASE_URL` to backend URL

## Notes from deck implemented

- Single-strip multimodal input (`text`, `voice`, `image` modes)
- Multi-category comparison (`groceries`, `travel`, `healthcare`, etc.)
- Personalized ranking signal (`price`, `rating`, `speed`, user context)
- One-click redirect to source app
- Lean canvas and roadmap sections for investor storytelling
