-- CROSS migration: complete SQL write-boundary hardening for evidence/report drafts
-- Date: 2026-03-06
-- Safe to re-run.
--
-- After this migration:
-- - authenticated browser sessions keep read access to app tables
-- - evidence and report-draft writes are expected to run through
--   authenticated Next.js API routes with service-role execution

-- evidence_items: remove remaining direct insert policy.
drop policy if exists "authenticated can insert evidence items" on evidence_items;

-- report_drafts: remove direct authenticated write/delete policies.
drop policy if exists "authenticated can insert report drafts" on report_drafts;
drop policy if exists "authenticated can update report drafts" on report_drafts;
drop policy if exists "authenticated can delete report drafts" on report_drafts;
