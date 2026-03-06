# 03 — POWER BI SPEC (v1)
## Data source
Power BI connects to Supabase SQL (outside the app).

## Recommended views
Create these views in Supabase to simplify Power BI modeling:

### vw_evidence_flat
- evidence_items joined to partners/themes/locations/program_types
- includes derived quarter/year
- includes verified flag

### vw_verification_summary
- totals, verified counts, verification rate by quarter/partner/theme

### vw_quarter_summary
- counts by quarter/year and category breakdowns

## Suggested visuals (MVP)
- Total evidence items
- Verified vs unverified
- Evidence by partner
- Evidence by theme
- Evidence by location
- Evidence by quarter/year
- Evidence mapped to report sections

## Embedding in CROSS
Use Power BI **Publish to web** and paste the iframe URL into:
- `.env` / Vercel env: `NEXT_PUBLIC_POWERBI_EMBED_URL`

## Risk note
Publish-to-web is shareable/public. Prefer aggregated metrics; avoid sensitive narrative/personal data in the report.
