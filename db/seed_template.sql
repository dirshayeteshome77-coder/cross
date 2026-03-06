-- db/seed_template.sql
-- Replace the partner placeholder names before running this in Supabase.

insert into partners (name)
values
  ('Partner A'),
  ('Partner B')
on conflict (name) do nothing;

insert into themes (name)
values
  ('Gender'),
  ('Environment'),
  ('Social Inclusion')
on conflict (name) do nothing;

insert into program_types (name)
values
  ('Program Type A')
on conflict (name) do nothing;

-- The report builder has 9 top-level quarterly sections.
insert into report_sections (name, sort_order)
values
  ('Country Summary', 1),
  ('Tracking Indicators', 2),
  ('Special Projects', 3),
  ('Volunteers', 4),
  ('Actions linked to thematics', 5),
  ('Success Story', 6),
  ('Outcome Based Schedule update', 7),
  ('Challenges and mitigations', 8),
  ('Updates and next steps', 9)
on conflict (name) do update
set sort_order = excluded.sort_order;

-- Run this file in Supabase SQL Editor after db/schema.sql has already been applied.
