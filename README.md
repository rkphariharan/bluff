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
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m pip install -r requirements.txt
"c:/Users/h19/OneDrive - Capgemini/Desktop/vscode/.py-global/Scripts/python.exe" -m uvicorn app.main:app --reload --port 8000
```

Set `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```
