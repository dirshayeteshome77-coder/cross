# CROSS — Central Repository for Organized Stories & Support

CROSS is a single-user internal web application for evidence capture, synthesis, and quarterly narrative reporting, backed by Supabase (SQL + Storage) and Power BI (analytics).

## Tech stack (strict)
- Web app (forms + UI)
- Supabase (SQL database + Storage)
- Power BI (connect to Supabase SQL; Publish-to-web embed via iframe)
- GitHub (repo)
- Vercel (deployment)

## What’s in this repo
- `app/`, `components/`, `lib/` — Next.js App Router scaffold for Slice 1
- `docs/` — Product specs, QA, implementation plan, and Codex review notes
- `db/` — Draft SQL schema and Power BI-facing views for Supabase
- `prompts/` — Slice prompts/templates for Codex/Cursor execution
- `.env.example` — environment variables for local dev and Vercel

## Run locally
1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and fill values when they are available.
3. Start the app:
   `npm run dev`
4. Open `http://localhost:3000/signin`

Slice 1 uses a mock localStorage login to enter the protected app shell. Real Supabase auth is intentionally deferred.

## Current routes
- `/signin`
- `/app/home`
- `/app/upload`
- `/app/library`
- `/app/verification`
- `/app/reports`
- `/app/analytics`
- `/app/settings`

## Next step
Open `CODEX_START_HERE.md`, then review `docs/10_IMPLEMENTATION_PLAN.md` before starting the next slice.

## Naming
From now on, the app is called **CROSS**.

Date: 2026-03-03
