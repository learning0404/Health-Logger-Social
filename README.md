# Health Logger Social

Multi-user health tracking PWA powered by Supabase.

## Features

- **Morning Check-in** (4 steps): Sleep quality, energy, stress, intention
- **Evening Review** (9 steps): Energy, sport, study/screen time, caffeine/alcohol, supplements, meals/hydration, social contact, reflection
- **Trends Dashboard**: Sleep & Recovery, Activity, Biometrics charts with correlation cards
- **Apple Health Import**: Streaming XML parser for Resting HR, HRV, Sleep, Steps, Calories, SpO2
- **Auth**: Email/password signup & login via Supabase Auth
- **PWA**: Installable with push notification reminders
- **i18n**: English & German
- **Themes**: Dark & Light mode (per-user preference)
- **Voice Input**: Web Speech API (EN/DE)
- **Bevel Tags**: Auto-generated insight tags per entry
- **RLS**: Row Level Security — users only see their own data

## Setup

### 1. Create Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note your **Project URL** and **anon/public key**

### 2. Set up database

Run the SQL from `api/setup-db.js` in the Supabase SQL Editor, OR deploy to Vercel and call:

```
GET /api/setup-db?key=YOUR_SERVICE_ROLE_KEY
```

### 3. Configure credentials

In `index.html`, replace:
```js
const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
```

### 4. Deploy to Vercel

```bash
npm i -g vercel
cd health-logger-social
vercel
```

Set environment variables in Vercel:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

### 5. Enable Email Auth

In Supabase Dashboard > Authentication > Providers, ensure Email is enabled.

## File Structure

```
├── index.html          # Entire app (HTML + CSS + JS)
├── api/
│   ├── setup-db.js     # One-time database setup
│   └── trends.js       # Authenticated trends endpoint
├── manifest.json       # PWA manifest
├── sw.js               # Service worker (caching + notifications)
├── icon-192.png        # App icon
├── icon-512.png        # App icon (large)
└── README.md
```

## Tech Stack

- **Frontend**: Single-file HTML + CSS + JS
- **Backend**: Supabase (Auth + PostgreSQL + RLS)
- **Charts**: Chart.js v4
- **Hosting**: Vercel (static + serverless)
- **Voice**: Web Speech API
- **PWA**: Service Worker + Web Manifest
