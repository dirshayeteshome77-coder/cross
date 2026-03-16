-- db/views.sql
-- Curated analytics-facing views for CROSS and Power BI.

drop view if exists vw_quarter_summary;
drop view if exists vw_verification_summary;
drop view if exists vw_evidence_flat;

-- ---------------------------------------------------------------------------
-- 1) Flattened evidence read model
-- One row per evidence item with taxonomy names and aggregated report sections.
-- reporting_period_label format: YYYY Q#
-- report_section_names is null when an evidence item has no mapped sections.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 2) Verification dashboard summary
-- Grouped by reporting period, partner, and theme.
-- verification_rate is a decimal fraction (0.0000 to 1.0000).
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 3) Quarter/category summary
-- Grouped by reporting period plus evidence type and taxonomy dimensions.
-- ---------------------------------------------------------------------------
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

-- Example queries:
-- select * from vw_evidence_flat order by event_date desc nulls last, created_at desc;
-- select * from vw_verification_summary order by year desc, quarter desc, partner_name, theme_name;
-- select * from vw_quarter_summary where year = 2025 and quarter = 'Q4' order by partner_name, theme_name;
