-- CROSS migration: contract parity + baseline performance/index/timestamp hardening
-- Date: 2026-03-06
-- Safe to re-run.

create extension if not exists "uuid-ossp";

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

create index if not exists idx_evidence_item_report_sections_report_section_id
  on evidence_item_report_sections (report_section_id);

create index if not exists idx_report_drafts_year_quarter
  on report_drafts (year, quarter);
