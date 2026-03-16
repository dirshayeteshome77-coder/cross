-- CROSS migration: restore public schema/table grants required by PostgREST
-- Date: 2026-03-08
-- Safe to re-run.
--
-- Purpose:
-- Ensure the Supabase Data API can expose CROSS relations in schema `public`
-- for authenticated app reads and service-role server writes.

grant usage on schema public to anon, authenticated, service_role;

grant select on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to authenticated;
grant all privileges on all sequences in schema public to service_role;

alter default privileges in schema public
grant select on tables to authenticated;

alter default privileges in schema public
grant all privileges on tables to service_role;

alter default privileges in schema public
grant usage, select on sequences to authenticated;

alter default privileges in schema public
grant all privileges on sequences to service_role;

notify pgrst, 'reload schema';
notify pgrst, 'reload config';
