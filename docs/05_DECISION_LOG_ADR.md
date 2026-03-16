# 05 — DECISION LOG (ADR)
Use this file to record decisions that affect the build.

## ADR-001: App name
- Decision: App name is CROSS (Central Repository for Organized Stories & Support).
- Date: 2026-03-03

## ADR-002: Storage
- Decision: Use Supabase Storage (Option A) for evidence files.
- Date: 2026-03-03

## ADR-003: Single-user access model
- Decision: Single-user app; simple email/password sign-in only; no self-serve sign-up, no Google OAuth, and no complex roles.
- Date: 2026-03-03

## ADR-004: Report export v1 format
- Decision: Export quarterly report drafts as downloadable HTML files in Slice 5.
- Date: 2026-03-06

## ADR-005: Evidence types in Settings (MVP)
- Decision: Keep evidence types fixed to schema enum values (`photo|pdf|docx|xlsx|note`) in MVP; show as reference in Settings, not CRUD-managed taxonomy.
- Date: 2026-03-06

## ADR-006: Report section taxonomy shape (MVP)
- Decision: Use 9 top-level report sections for MVP mapping and builder flow (single `Country Summary` row in taxonomy).
- Date: 2026-03-06

## ADR-007: Server-side privileged write boundary (hardening)
- Decision: Route all privileged writes through Next.js API handlers that verify bearer token auth and execute with `SUPABASE_SERVICE_ROLE_KEY` on server (evidence upload/create/detail/verify, report draft create/save, settings CRUD). Direct browser write policies for evidence/report/taxonomy/storage are removed via migrations `20260306_005`-`20260306_007`.
- Date: 2026-03-06

## ADR-008: Quarterly report builder structure
- Decision: `docs/01_QUARTERLY_REPORT_BUILDER.md` is the canonical structure for the Slice 5 report editor and `report_drafts.content_json`. Structured rows/cards/pairs are required where specified there; multiline narrative fields use standard web text areas in MVP instead of an external rich-text editor.
- Date: 2026-03-08
