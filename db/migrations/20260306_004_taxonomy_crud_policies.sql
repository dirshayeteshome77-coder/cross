-- CROSS migration: authenticated taxonomy CRUD policies for Settings module
-- Date: 2026-03-06
-- Safe to re-run.

-- partners
drop policy if exists "authenticated can read partners" on partners;
create policy "authenticated can read partners"
on partners for select to authenticated
using (true);

drop policy if exists "authenticated can insert partners" on partners;
create policy "authenticated can insert partners"
on partners for insert to authenticated
with check (true);

drop policy if exists "authenticated can update partners" on partners;
create policy "authenticated can update partners"
on partners for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete partners" on partners;
create policy "authenticated can delete partners"
on partners for delete to authenticated
using (true);

-- themes
drop policy if exists "authenticated can read themes" on themes;
create policy "authenticated can read themes"
on themes for select to authenticated
using (true);

drop policy if exists "authenticated can insert themes" on themes;
create policy "authenticated can insert themes"
on themes for insert to authenticated
with check (true);

drop policy if exists "authenticated can update themes" on themes;
create policy "authenticated can update themes"
on themes for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete themes" on themes;
create policy "authenticated can delete themes"
on themes for delete to authenticated
using (true);

-- locations
drop policy if exists "authenticated can read locations" on locations;
create policy "authenticated can read locations"
on locations for select to authenticated
using (true);

drop policy if exists "authenticated can insert locations" on locations;
create policy "authenticated can insert locations"
on locations for insert to authenticated
with check (true);

drop policy if exists "authenticated can update locations" on locations;
create policy "authenticated can update locations"
on locations for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete locations" on locations;
create policy "authenticated can delete locations"
on locations for delete to authenticated
using (true);

-- program_types
drop policy if exists "authenticated can read program types" on program_types;
create policy "authenticated can read program types"
on program_types for select to authenticated
using (true);

drop policy if exists "authenticated can insert program types" on program_types;
create policy "authenticated can insert program types"
on program_types for insert to authenticated
with check (true);

drop policy if exists "authenticated can update program types" on program_types;
create policy "authenticated can update program types"
on program_types for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete program types" on program_types;
create policy "authenticated can delete program types"
on program_types for delete to authenticated
using (true);

-- report_sections
drop policy if exists "authenticated can read report sections" on report_sections;
create policy "authenticated can read report sections"
on report_sections for select to authenticated
using (true);

drop policy if exists "authenticated can insert report sections" on report_sections;
create policy "authenticated can insert report sections"
on report_sections for insert to authenticated
with check (true);

drop policy if exists "authenticated can update report sections" on report_sections;
create policy "authenticated can update report sections"
on report_sections for update to authenticated
using (true)
with check (true);

drop policy if exists "authenticated can delete report sections" on report_sections;
create policy "authenticated can delete report sections"
on report_sections for delete to authenticated
using (true);
