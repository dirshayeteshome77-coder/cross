# 98 — SLICE 01 COMPLETION NOTE

## How to run locally
1. Run `npm install`
2. Copy `.env.example` to `.env.local`
3. Start the app with `npm run dev`
4. Open `http://localhost:3000/signin`

## Pages that exist
- `/signin`
- `/app/home`
- `/app/upload`
- `/app/library`
- `/app/verification`
- `/app/reports`
- `/app/analytics`
- `/app/settings`

## What is mocked
- Sign-in is temporary and client-side only.
- The app stores `cross_authed=true` in `localStorage` to allow entry into the protected shell.
- Sign out removes that value and sends the user back to `/signin`.
- No real Supabase authentication, file upload, SQL writes, or Power BI iframe embed has been implemented yet.

## What is next for Slice 2
- Build the Upload Evidence workflow.
- Read taxonomy options from Supabase.
- Upload files to Supabase Storage.
- Save evidence metadata to Supabase SQL with the required fields from the spec.
