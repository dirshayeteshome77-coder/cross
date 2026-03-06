# 97 — SLICE 02 COMPLETION NOTE

## How to run
1. Run `npm install`
2. Add `.env.local` with:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Make sure the Supabase schema and bucket setup from `docs/20_SLICE_02_SETUP.md` are complete
4. Run `npm run dev`
5. Open `http://localhost:3000/signin`
6. Sign in with the mock login and open `/app/upload`

## What env vars are required
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Note: CROSS quarters follow the reporting template: Q3 = Oct-Dec; Q4 = Jan-Mar (belongs to previous reporting year).

## What Supabase objects must exist
- Storage bucket: `evidence`
- Tables from `db/schema.sql`, especially:
  - `partners`
  - `themes`
  - `locations`
  - `program_types`
  - `evidence_items`
- Seed rows for at least:
  - 1 active partner
  - 1 active theme

## What was implemented
- Added a browser Supabase client helper in `lib/supabase/client.ts`
- Added Slice 2 typing for taxonomy rows and evidence inserts in `lib/supabase/types.ts`
- Replaced the Upload page placeholder with a working evidence intake form
- Added taxonomy loading from Supabase for partners, themes, locations, and program types
- Added required field enforcement for title, partner, theme, evidence type, event date, and file
- Added quarter/year derivation from event date using CROSS reporting quarters
- Added the required Storage path convention:
  `evidence/{YYYY}/{Q#}/{partner_slug}/{evidence_id}/{original_filename}`
- Added upload error handling and best-effort cleanup when SQL insert fails after Storage upload
- Added setup instructions in `docs/20_SLICE_02_SETUP.md`
- Added seed SQL in `db/seed_template.sql`

## What remains for Slice 3
- Build the Evidence Library list UI
- Read uploaded evidence records back from Supabase
- Add search, filters, and newest-first sorting
- Keep verification and detail editing for later slices
