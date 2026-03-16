-- CROSS migration: authenticated-role RLS and Storage policy hardening
-- Date: 2026-03-06
-- Safe to re-run.

-- Ensure RLS is enabled on app tables.
alter table partners enable row level security;
alter table themes enable row level security;
alter table locations enable row level security;
alter table program_types enable row level security;
alter table report_sections enable row level security;
alter table evidence_items enable row level security;
alter table evidence_item_report_sections enable row level security;
alter table report_drafts enable row level security;

-- Remove common legacy anon policies from earlier setup instructions.
drop policy if exists "anon can read partners" on partners;
drop policy if exists "anon can read themes" on themes;
drop policy if exists "anon can read locations" on locations;
drop policy if exists "anon can read program types" on program_types;
drop policy if exists "anon can insert evidence items" on evidence_items;
drop policy if exists "anon can read evidence items" on evidence_items;

drop policy if exists "anon can read evidence objects" on storage.objects;
drop policy if exists "anon can upload evidence objects" on storage.objects;
drop policy if exists "anon can delete evidence objects" on storage.objects;

-- Recreate authenticated-role policies with stable names.
drop policy if exists "authenticated can read partners" on partners;
create policy "authenticated can read partners"
on partners for select to authenticated
using (active = true);

drop policy if exists "authenticated can read themes" on themes;
create policy "authenticated can read themes"
on themes for select to authenticated
using (active = true);

drop policy if exists "authenticated can read locations" on locations;
create policy "authenticated can read locations"
on locations for select to authenticated
using (active = true);

drop policy if exists "authenticated can read program types" on program_types;
create policy "authenticated can read program types"
on program_types for select to authenticated
using (active = true);

drop policy if exists "authenticated can read report sections" on report_sections;
create policy "authenticated can read report sections"
on report_sections for select to authenticated
using (active = true);

drop policy if exists "authenticated can read evidence items" on evidence_items;
create policy "authenticated can read evidence items"
on evidence_items for select to authenticated
using (true);

drop policy if exists "authenticated can insert evidence items" on evidence_items;
create policy "authenticated can insert evidence items"
on evidence_items for insert to authenticated
with check (true);

drop policy if exists "authenticated can update evidence items" on evidence_items;
create policy "authenticated can update evidence items"
on evidence_items for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete evidence items" on evidence_items;
create policy "authenticated can delete evidence items"
on evidence_items for delete to authenticated
using (true);

drop policy if exists "authenticated can read evidence mappings" on evidence_item_report_sections;
create policy "authenticated can read evidence mappings"
on evidence_item_report_sections for select to authenticated
using (true);

drop policy if exists "authenticated can insert evidence mappings" on evidence_item_report_sections;
create policy "authenticated can insert evidence mappings"
on evidence_item_report_sections for insert to authenticated
with check (true);

drop policy if exists "authenticated can update evidence mappings" on evidence_item_report_sections;
create policy "authenticated can update evidence mappings"
on evidence_item_report_sections for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete evidence mappings" on evidence_item_report_sections;
create policy "authenticated can delete evidence mappings"
on evidence_item_report_sections for delete to authenticated
using (true);

drop policy if exists "authenticated can read report drafts" on report_drafts;
create policy "authenticated can read report drafts"
on report_drafts for select to authenticated
using (true);

drop policy if exists "authenticated can insert report drafts" on report_drafts;
create policy "authenticated can insert report drafts"
on report_drafts for insert to authenticated
with check (true);

drop policy if exists "authenticated can update report drafts" on report_drafts;
create policy "authenticated can update report drafts"
on report_drafts for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete report drafts" on report_drafts;
create policy "authenticated can delete report drafts"
on report_drafts for delete to authenticated
using (true);

-- Storage policies for bucket `evidence`.
drop policy if exists "authenticated can read evidence objects" on storage.objects;
create policy "authenticated can read evidence objects"
on storage.objects for select to authenticated
using (bucket_id = 'evidence');

drop policy if exists "authenticated can upload evidence objects" on storage.objects;
create policy "authenticated can upload evidence objects"
on storage.objects for insert to authenticated
with check (bucket_id = 'evidence');

drop policy if exists "authenticated can update evidence objects" on storage.objects;
create policy "authenticated can update evidence objects"
on storage.objects for update to authenticated
using (bucket_id = 'evidence')
with check (bucket_id = 'evidence');

drop policy if exists "authenticated can delete evidence objects" on storage.objects;
create policy "authenticated can delete evidence objects"
on storage.objects for delete to authenticated
using (bucket_id = 'evidence');
