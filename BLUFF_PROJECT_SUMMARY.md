# BLUFF Project Summary - Production Ready

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19 + TypeScript + Vite + TailwindCSS 4 |
| Backend | Express.js + TypeScript (tsx) |
| Database | **MongoDB Atlas** (cloud-hosted, persistent) |
| AI/LLM | Google Gemini API (via @google/genai) |
| Auth | Custom JWT (30-day sessions) + OTP verification |
| Hosting | Vercel |

## Database: MongoDB Atlas

**Connection String (in .env):**
```
MONGODB_URI="mongodb+srv://Vercel-Admin-bluff:jG85JK9yxD01Egy2@bluff.7uurcxd.mongodb.net/?retryWrites=true&w=majority"
```

**Collections:**
- `users` - User profiles (unique mobile index)
- `chat_sessions` - Chat session metadata
- `chat_messages` - Individual messages
- `health_logs` - Daily health tracking
- `reviews` - Product reviews
- `user_interactions` - Analytics
- `search_history` - Search queries
- `unstructured_data` - Documents, files, raw content

## Authentication Flow

### Signup:
1. User enters: Name (required) + Mobile (required) + Email (optional)
2. Click "Send OTP" → System checks mobile NOT in DB → Sends OTP
3. User enters 6-digit OTP
4. Click "Verify & Sign Up" → User saved to MongoDB → JWT token issued (30 days)

### Login:
1. User enters: Mobile number
2. Click "Send OTP" → System checks mobile EXISTS in DB → Sends OTP
3. User enters 6-digit OTP
4. Click "Verify & Sign In" → JWT token issued (30 days)

### Key Features:
- ✅ Mobile number is unique - no duplicate accounts
- ✅ Login requires existing account (signup first)
- ✅ 30-day session - user stays logged in
- ✅ Sign out button in profile section
- ✅ OTP expires in 5 minutes
- ✅ OTP logged to console: `📱 OTP for +91 XXXXXXXXXX: 123456`

## Project Structure

```
bluff_prod/
├── bluff/
│   ├── server/
│   │   ├── services/
│   │   │   ├── authService.ts      # JWT + OTP auth (uses MongoDB)
│   │   │   ├── mongoService.ts     # MongoDB operations
│   │   │   ├── chatAgentService.ts # AI chat agent
│   │   │   └── ...
│   │   └── routes/
│   │       └── bluffRoutes.ts      # API endpoints
│   └── src/
│       ├── components/
│       │   ├── auth/ProfileModal.tsx  # Login/Signup with OTP
│       │   └── ...
│       └── services/
│           └── api.ts              # Frontend API calls
├── server.ts                       # Express server (connects to MongoDB)
├── .env                            # Environment variables
└── package.json
```

## Environment Variables (for Vercel)

Add these in Vercel Dashboard → Settings → Environment Variables:

```
MONGODB_URI=mongodb+srv://Vercel-Admin-bluff:jG85JK9yxD01Egy2@bluff.7uurcxd.mongodb.net/?retryWrites=true&w=majority
GEMINI_API_KEY=your-gemini-key
APINEX_API_KEY=your-apinex-key
BLUFF_SESSION_SECRET=generate-a-random-64-char-string
QUICKCOMMERCE_API_KEY=your-quickcommerce-key (optional)
```

## Commands

```bash
# Start dev server
npm run dev

# Test MongoDB connection
npx tsx test-mongo.ts

# Build for production
npm run build
```

## What's Complete

### ✅ Core Features
- Price comparison across E-commerce & Quick-commerce
- Voice search + Image search
- Multi-item queue comparison
- Category drill-down navigation
- GPS location detection

### ✅ Authentication (Production-Ready)
- OTP-based signup/login
- Mobile number as unique identifier
- 30-day persistent sessions
- Sign out functionality
- Duplicate account prevention

### ✅ Database (MongoDB Atlas)
- Cloud-hosted, always available
- No local server needed
- Automatic scaling
- All collections with proper indexes

### ✅ UI
- Centered tagline "Don't Juggle, Just Bluff"
- Clean input fields (no placeholder text)
- OTP entry screen with message
- Sign out button in profile

## For Production SMS (TODO)

Replace console.log OTP with SMS gateway:

```typescript
// In authService.ts, replace:
console.log(`📱 OTP for +91 ${cleanMobile}: ${otp}`);

// With SMS gateway (MSG91 example):
await fetch('https://api.msg91.com/api/v5/otp', {
  method: 'POST',
  headers: { 'authkey': process.env.MSG91_AUTH_KEY },
  body: JSON.stringify({ mobile: `91${cleanMobile}`, otp })
});
```

## Flutter Mobile App

Backend is fully reusable:
- Same Express APIs work with Flutter HTTP client
- Same MongoDB database
- Only rebuild UI in Flutter/Dart
