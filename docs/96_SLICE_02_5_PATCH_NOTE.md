# 96 — SLICE 02.5 PATCH NOTE

## What changed
- Confirmed `/app/upload` renders only `UploadEvidenceForm`.
- Updated quarter/year derivation to follow CROSS reporting quarters instead of calendar quarters.
- Updated the upload page helper text and Slice 2 docs to reflect the reporting-quarter rules.

## Why
- Slice 3 depends on consistent quarter and reporting-year values in both Storage paths and `evidence_items`.
- The previous logic treated quarters as calendar quarters, which would misclassify Q4 records and assign the wrong reporting year for January through March.

## Quarter derivation examples
- `2025-10-15` => `Q3`, year `2025`
- `2025-12-01` => `Q3`, year `2025`
- `2026-01-10` => `Q4`, year `2025`
- `2026-03-30` => `Q4`, year `2025`
- `2026-04-01` => `Q1`, year `2026`
