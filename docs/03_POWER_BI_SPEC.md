# 03 — POWER BI SPEC

## Purpose
Define the approved Power BI integration boundary for CROSS.

## Scope
- Power BI reads Supabase SQL outside the app.
- CROSS does not build a separate analytics engine.
- CROSS only embeds the approved Power BI Publish-to-web report at `/app/analytics`.

## Approved stack
- Next.js
- Supabase
- Power BI
- GitHub
- Vercel

## Data contract
Power BI should read these curated SQL views from Supabase:
- `vw_evidence_flat`
- `vw_verification_summary`
- `vw_quarter_summary`

These views are defined in `db/views.sql`.

## App contract
- The analytics page route is `/app/analytics`.
- The page reads `NEXT_PUBLIC_POWERBI_EMBED_URL`.
- If the URL is present and valid, CROSS renders the Power BI iframe.
- If the URL is missing, CROSS shows a clean "not connected yet" state.
- If the URL is invalid, CROSS shows a clean invalid-config state.

## Explicit non-goals
- No custom analytics database inside CROSS
- No new BI tool inside CROSS
- No duplicated analytics logic in the app
- No report authoring inside Power BI

## Live setup checklist
1. Apply `db/schema.sql`
2. Apply all files in `db/migrations/`
3. Apply `db/views.sql`
4. Create the `evidence` bucket
5. Seed taxonomy rows with `db/seed_template.sql`
6. Build and publish the Power BI report
7. Paste the Publish-to-web iframe URL into `NEXT_PUBLIC_POWERBI_EMBED_URL`
