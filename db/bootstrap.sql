-- CROSS Supabase bootstrap
-- Run this file in the Supabase SQL Editor for a fresh CROSS project.
--
-- What this does:
-- - creates the full application schema
-- - applies the final RLS/grant state expected by the app
-- - creates the `evidence` Storage bucket
-- - seeds the fixed report section taxonomy
-- - creates the analytics views used by library/reporting flows
--
-- What still needs to happen after this:
-- - create at least one Supabase auth user for `/signin`
-- - add partners/themes/program types in Settings or run `db/seed_template.sql`
-- - set env vars in `.env.local` / deployment

create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------

create table if not exists partners (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists themes (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists locations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  parent_id uuid references locations(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists program_types (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists report_sections (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists evidence_items (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  keywords text,
  notes text,
  search_document tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(keywords, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(notes, '')), 'C')
  ) stored,
  partner_id uuid not null references partners(id),
  theme_id uuid not null references themes(id),
  location_id uuid references locations(id),
  program_type_id uuid references program_types(id),
  evidence_type text not null check (evidence_type in ('photo', 'pdf', 'docx', 'xlsx', 'note')),
  event_date date not null,
  quarter text not null check (quarter in ('Q1', 'Q2', 'Q3', 'Q4')),
  year int not null,
  verified boolean not null default false,
  verified_at timestamptz,
  verification_note text,
  storage_bucket text,
  storage_path text,
  original_filename text,
  file_mime_type text,
  file_size int,
  file_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists evidence_item_report_sections (
  evidence_item_id uuid not null references evidence_items(id) on delete cascade,
  report_section_id uuid not null references report_sections(id) on delete cascade,
  primary key (evidence_item_id, report_section_id)
);

create table if not exists report_drafts (
  id uuid primary key default uuid_generate_v4(),
  quarter text not null check (quarter in ('Q1', 'Q2', 'Q3', 'Q4')),
  year int not null,
  filters_json jsonb not null default '{}'::jsonb,
  content_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists evidence_import_log (
  id uuid primary key default uuid_generate_v4(),
  file_path text not null,
  file_hash text,
  evidence_item_id uuid references evidence_items(id) on delete set null,
  partner text,
  theme text,
  report_section text,
  status text not null check (
    status in (
      'imported',
      'skipped_duplicate',
      'skipped_invalid_metadata',
      'skipped_unsupported_type',
      'error'
    )
  ),
  error_message text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Constraints, triggers, and indexes
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_evidence_items_storage_consistency'
  ) then
    alter table evidence_items
      add constraint chk_evidence_items_storage_consistency
      check (
        (
          evidence_type = 'note'
          and storage_bucket is null
          and storage_path is null
          and original_filename is null
          and file_mime_type is null
          and file_size is null
        )
        or
        (
          evidence_type in ('photo', 'pdf', 'docx', 'xlsx')
          and storage_bucket is not null
          and storage_path is not null
          and original_filename is not null
          and file_mime_type is not null
          and file_size is not null
        )
      );
  end if;
end
$$;

create or replace function set_updated_at_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_evidence_items_updated_at'
  ) then
    create trigger trg_evidence_items_updated_at
    before update on evidence_items
    for each row
    execute function set_updated_at_timestamp();
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_report_drafts_updated_at'
  ) then
    create trigger trg_report_drafts_updated_at
    before update on report_drafts
    for each row
    execute function set_updated_at_timestamp();
  end if;
end
$$;

create index if not exists idx_evidence_items_created_at_desc
  on evidence_items (created_at desc);

create index if not exists idx_evidence_items_event_date
  on evidence_items (event_date);

create index if not exists idx_evidence_items_year_quarter
  on evidence_items (year, quarter);

create index if not exists idx_evidence_items_partner_id
  on evidence_items (partner_id);

create index if not exists idx_evidence_items_theme_id
  on evidence_items (theme_id);

create index if not exists idx_evidence_items_location_id
  on evidence_items (location_id);

create index if not exists idx_evidence_items_program_type_id
  on evidence_items (program_type_id);

create index if not exists idx_evidence_items_evidence_type
  on evidence_items (evidence_type);

create index if not exists idx_evidence_items_verified
  on evidence_items (verified);

create index if not exists idx_evidence_items_search_document
  on evidence_items using gin (search_document);

create index if not exists idx_evidence_items_file_hash
  on evidence_items (file_hash)
  where file_hash is not null;

create index if not exists idx_evidence_item_report_sections_report_section_id
  on evidence_item_report_sections (report_section_id);

create index if not exists idx_report_drafts_year_quarter
  on report_drafts (year, quarter);

create index if not exists idx_evidence_import_log_created_at_desc
  on evidence_import_log (created_at desc);

create index if not exists idx_evidence_import_log_file_hash
  on evidence_import_log (file_hash)
  where file_hash is not null;

-- ---------------------------------------------------------------------------
-- Fixed taxonomy seed
-- ---------------------------------------------------------------------------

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
set
  sort_order = excluded.sort_order,
  active = true;

-- ---------------------------------------------------------------------------
-- Storage bucket
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('evidence', 'evidence', false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Final RLS state
-- ---------------------------------------------------------------------------

alter table partners enable row level security;
alter table themes enable row level security;
alter table locations enable row level security;
alter table program_types enable row level security;
alter table report_sections enable row level security;
alter table evidence_items enable row level security;
alter table evidence_item_report_sections enable row level security;
alter table report_drafts enable row level security;
alter table evidence_import_log enable row level security;

drop policy if exists "authenticated can read partners" on partners;
create policy "authenticated can read partners"
on partners for select to authenticated
using (true);

drop policy if exists "authenticated can read themes" on themes;
create policy "authenticated can read themes"
on themes for select to authenticated
using (true);

drop policy if exists "authenticated can read locations" on locations;
create policy "authenticated can read locations"
on locations for select to authenticated
using (true);

drop policy if exists "authenticated can read program types" on program_types;
create policy "authenticated can read program types"
on program_types for select to authenticated
using (true);

drop policy if exists "authenticated can read report sections" on report_sections;
create policy "authenticated can read report sections"
on report_sections for select to authenticated
using (true);

drop policy if exists "authenticated can read evidence items" on evidence_items;
create policy "authenticated can read evidence items"
on evidence_items for select to authenticated
using (true);

drop policy if exists "authenticated can read evidence mappings" on evidence_item_report_sections;
create policy "authenticated can read evidence mappings"
on evidence_item_report_sections for select to authenticated
using (true);

drop policy if exists "authenticated can read report drafts" on report_drafts;
create policy "authenticated can read report drafts"
on report_drafts for select to authenticated
using (true);

drop policy if exists "authenticated can read evidence objects" on storage.objects;
create policy "authenticated can read evidence objects"
on storage.objects for select to authenticated
using (bucket_id = 'evidence');

-- ---------------------------------------------------------------------------
-- Data API grants
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- Analytics views
-- ---------------------------------------------------------------------------

drop view if exists vw_quarter_summary;
drop view if exists vw_verification_summary;
drop view if exists vw_evidence_flat;

create or replace view vw_evidence_flat as
with report_section_map as (
  select
    eirs.evidence_item_id,
    string_agg(
      rs.name,
      ', ' order by coalesce(rs.sort_order, 0), rs.name
    ) as report_section_names
  from evidence_item_report_sections eirs
  join report_sections rs on rs.id = eirs.report_section_id
  group by eirs.evidence_item_id
)
select
  e.id as evidence_id,
  e.title,
  e.keywords,
  e.notes,
  e.partner_id,
  p.name as partner_name,
  e.theme_id,
  t.name as theme_name,
  e.location_id,
  l.name as location_name,
  e.program_type_id,
  pt.name as program_type_name,
  e.evidence_type,
  e.event_date,
  e.quarter,
  e.year,
  concat(e.year, ' ', e.quarter) as reporting_period_label,
  e.verified,
  e.verified_at,
  e.verification_note,
  e.storage_bucket,
  e.storage_path,
  e.original_filename,
  e.file_mime_type,
  e.file_size,
  rsm.report_section_names,
  e.created_at,
  e.updated_at
from evidence_items e
left join partners p on p.id = e.partner_id
left join themes t on t.id = e.theme_id
left join locations l on l.id = e.location_id
left join program_types pt on pt.id = e.program_type_id
left join report_section_map rsm on rsm.evidence_item_id = e.id;

create or replace view vw_verification_summary as
select
  flat.year,
  flat.quarter,
  flat.partner_id,
  flat.partner_name,
  flat.theme_id,
  flat.theme_name,
  count(*)::int as total_evidence_items,
  count(*) filter (where flat.verified)::int as verified_evidence_items,
  count(*) filter (where not flat.verified)::int as unverified_evidence_items,
  coalesce(
    round(
      (count(*) filter (where flat.verified))::numeric / nullif(count(*), 0),
      4
    ),
    0
  ) as verification_rate
from vw_evidence_flat flat
group by
  flat.year,
  flat.quarter,
  flat.partner_id,
  flat.partner_name,
  flat.theme_id,
  flat.theme_name;

create or replace view vw_quarter_summary as
select
  flat.year,
  flat.quarter,
  flat.evidence_type,
  flat.partner_id,
  flat.partner_name,
  flat.theme_id,
  flat.theme_name,
  flat.location_id,
  flat.location_name,
  flat.program_type_id,
  flat.program_type_name,
  count(*)::int as evidence_count,
  count(*) filter (where flat.verified)::int as verified_evidence_count,
  count(*) filter (where not flat.verified)::int as unverified_evidence_count
from vw_evidence_flat flat
group by
  flat.year,
  flat.quarter,
  flat.evidence_type,
  flat.partner_id,
  flat.partner_name,
  flat.theme_id,
  flat.theme_name,
  flat.location_id,
  flat.location_name,
  flat.program_type_id,
  flat.program_type_name;

grant select on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;

notify pgrst, 'reload schema';
notify pgrst, 'reload config';
