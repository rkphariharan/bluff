# Bluff

Full-stack MVP for Bluff.

- Frontend: Next.js (Vercel-ready)
- Backend: FastAPI
- Flow: search by text/voice/image -> compare providers -> add to cart -> redirect per platform

## Current Product Scope

- Minimal homepage UI with `BLUFF` brand + Login button
- Login/Signup profile capture (`name`, `email`, `contact number`, `password`)
- Categories: `ecom`, `qcom`, `food`, `travel`, `ticket`
- Simple comparison table: provider, cost, time, rating, redirect
- Cart for multi-platform items with grouped checkout redirects
- Profile section to link supported apps (personalization demo)

## Project Structure

- `frontend/` Next.js UI, mock APIs, local cart/profile state
- `backend/` FastAPI `/search`, `/auth/signup`, `/auth/login`

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Run Full Stack

```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --port 8000
```

Set `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

## Demo URLs

Use these shareable links for walkthrough/demo recordings:

- `http://localhost:3000?demo=pizza&cat=food`
- `http://localhost:3000?demo=iPhone+15&cat=ecom`
- `http://localhost:3000?demo=movie+tickets&cat=ticket`

`?q=` is also supported, but `?demo=` is recommended for demo sharing.
