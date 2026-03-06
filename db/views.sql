-- db/views.sql
-- Power BI-friendly views

create or replace view vw_evidence_flat as
select
  e.id,
  e.title,
  e.notes,
  e.evidence_type,
  e.event_date,
  e.quarter,
  e.year,
  e.verified,
  e.verified_at,
  e.storage_bucket,
  e.storage_path,
  e.original_filename,
  e.file_mime_type,
  e.file_size,
  e.created_at,
  p.name as partner_name,
  t.name as theme_name,
  l.name as location_name,
  pt.name as program_type_name
from evidence_items e
join partners p on p.id = e.partner_id
join themes t on t.id = e.theme_id
left join locations l on l.id = e.location_id
left join program_types pt on pt.id = e.program_type_id;

create or replace view vw_verification_summary as
select
  year,
  quarter,
  partner_name,
  theme_name,
  count(*) as total_items,
  count(*) filter (where verified) as verified_items,
  case when count(*) = 0 then 0 else (count(*) filter (where verified))::numeric / count(*) end as verification_rate
from vw_evidence_flat
group by year, quarter, partner_name, theme_name;

create or replace view vw_quarter_summary as
select
  year,
  quarter,
  count(*) as total_items,
  count(*) filter (where verified) as verified_items
from evidence_items
group by year, quarter;
