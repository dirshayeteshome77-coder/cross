-- CROSS migration: enforce server-side boundary for privileged writes
-- Date: 2026-03-06
-- Safe to re-run.
--
-- This migration removes authenticated-role direct write policies for:
-- - evidence update paths
-- - evidence/report-section mapping writes
-- - taxonomy CRUD writes
--
-- Writes are expected to flow through authenticated Next.js API routes
-- that verify bearer token identity and execute privileged operations
-- with service-role credentials on the server.

-- evidence_items: keep authenticated insert/read for upload and browsing;
-- remove authenticated update/delete to force server boundary.
drop policy if exists "authenticated can update evidence items" on evidence_items;
drop policy if exists "authenticated can delete evidence items" on evidence_items;

-- evidence_item_report_sections: keep read, remove direct writes.
drop policy if exists "authenticated can insert evidence mappings" on evidence_item_report_sections;
drop policy if exists "authenticated can update evidence mappings" on evidence_item_report_sections;
drop policy if exists "authenticated can delete evidence mappings" on evidence_item_report_sections;

-- taxonomy write policies from migration 20260306_004 are removed;
-- read policies remain in place.
drop policy if exists "authenticated can insert partners" on partners;
drop policy if exists "authenticated can update partners" on partners;
drop policy if exists "authenticated can delete partners" on partners;

drop policy if exists "authenticated can insert themes" on themes;
drop policy if exists "authenticated can update themes" on themes;
drop policy if exists "authenticated can delete themes" on themes;

drop policy if exists "authenticated can insert locations" on locations;
drop policy if exists "authenticated can update locations" on locations;
drop policy if exists "authenticated can delete locations" on locations;

drop policy if exists "authenticated can insert program types" on program_types;
drop policy if exists "authenticated can update program types" on program_types;
drop policy if exists "authenticated can delete program types" on program_types;

drop policy if exists "authenticated can insert report sections" on report_sections;
drop policy if exists "authenticated can update report sections" on report_sections;
drop policy if exists "authenticated can delete report sections" on report_sections;
