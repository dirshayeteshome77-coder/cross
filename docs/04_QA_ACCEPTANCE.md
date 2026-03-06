# 04 — QA & ACCEPTANCE (MVP)
## Core acceptance criteria
- Sign-in works.
- Evidence upload works for: photo/pdf/docx/xlsx.
- Uploaded files are stored in Supabase Storage and downloadable.
- Required metadata enforced at form + database constraints.
- Quarter and year are derived correctly from Event Date using CROSS reporting quarters: Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4 Jan-Mar with Q4 assigned to the previous reporting year.
- Storage path follows `evidence/{YYYY}/{Q#}/{partner_slug}/{evidence_id}/{original_filename}`.
- Upload page blocks submit and explains how to seed Supabase when Partners or Themes are missing.
- If SQL insert fails after upload, the app attempts to delete the uploaded file.
- Evidence Library search + filters return correct items.
- Evidence Library search matches title and notes.
- Evidence Library filters apply correctly for year, quarter, partner, theme, location, program type, evidence type, and verified status.
- Evidence Library rows render newest-first by `created_at`.
- Evidence Library pagination works and total count remains consistent across pages.
- Evidence Library does not crash when joined display names are missing; it falls back to IDs.
- Quarterly Report Builder loads, saves a draft, and exports output.
- Analytics page loads the Power BI iframe.

## Regression checklist
- After schema change: app still reads/writes evidence_items.
- After view change: Power BI dataset refresh still succeeds.
- After UI change: upload + filters still work.
