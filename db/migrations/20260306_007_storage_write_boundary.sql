-- CROSS migration: enforce server-side Storage write boundary
-- Date: 2026-03-06
-- Safe to re-run.
--
-- After this migration, authenticated browser sessions retain read access
-- to evidence objects, while writes are expected to flow through server
-- API routes using service-role credentials.

drop policy if exists "authenticated can upload evidence objects" on storage.objects;
drop policy if exists "authenticated can update evidence objects" on storage.objects;
drop policy if exists "authenticated can delete evidence objects" on storage.objects;
