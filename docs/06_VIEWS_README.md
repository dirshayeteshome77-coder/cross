# 06 - Views README

## Purpose
- `vw_evidence_flat`: one-row-per-evidence analytics/read model with taxonomy names and aggregated report section names.
- `vw_verification_summary`: verification dashboard rollup by `year`, `quarter`, `partner`, and `theme`.
- `vw_quarter_summary`: quarter/category rollup by `year`, `quarter`, `evidence_type`, `partner`, `theme`, `location`, and `program_type`.

## Column Lists
`vw_evidence_flat`
- `evidence_id`
- `title`
- `keywords`
- `notes`
- `partner_id`
- `partner_name`
- `theme_id`
- `theme_name`
- `location_id`
- `location_name`
- `program_type_id`
- `program_type_name`
- `evidence_type`
- `event_date`
- `quarter`
- `year`
- `reporting_period_label`
- `verified`
- `verified_at`
- `verification_note`
- `storage_bucket`
- `storage_path`
- `original_filename`
- `file_mime_type`
- `file_size`
- `report_section_names`
- `created_at`
- `updated_at`

`vw_verification_summary`
- `year`
- `quarter`
- `partner_id`
- `partner_name`
- `theme_id`
- `theme_name`
- `total_evidence_items`
- `verified_evidence_items`
- `unverified_evidence_items`
- `verification_rate`

`vw_quarter_summary`
- `year`
- `quarter`
- `evidence_type`
- `partner_id`
- `partner_name`
- `theme_id`
- `theme_name`
- `location_id`
- `location_name`
- `program_type_id`
- `program_type_name`
- `evidence_count`
- `verified_evidence_count`
- `unverified_evidence_count`

## Example Queries
```sql
select *
from vw_evidence_flat
order by event_date desc nulls last, created_at desc;

select *
from vw_verification_summary
order by year desc, quarter desc, partner_name, theme_name;

select *
from vw_quarter_summary
where year = 2025
  and quarter = 'Q4'
order by partner_name, theme_name, location_name;
```

## Power BI Usage
- Use `vw_evidence_flat` for detailed tables, filtering, and drill-through without expanding many-to-many report-section joins in Power BI.
- Use `vw_verification_summary` for verification KPI cards, partner/theme verification charts, and quarter trend visuals.
- Use `vw_quarter_summary` for quarter-level category breakdowns by evidence type and taxonomy dimensions.
- Format `verification_rate` as a percentage in Power BI. The SQL view returns it as a decimal fraction, so `0.7500` means `75.00%`.

## Future Library Usage
- Future `/app/library` reads can use `vw_evidence_flat` as a one-row-per-evidence source without rejoining taxonomy tables.
- The view already supports direct filtering on `partner_id`, `theme_id`, `location_id`, `program_type_id`, `evidence_type`, `quarter`, `year`, and `verified`.
- Library search can read `title` and `notes` from the flattened row, while report-section filtering can use `report_section_names` without multiplying evidence rows.

## Assumptions
- `reporting_period_label` uses the format `YYYY Q#`, for example `2025 Q4`.
- `report_section_names` returns `null` when an evidence item has no mapped report sections.
- Taxonomy joins are `left join` so orphaned or temporarily missing taxonomy rows do not break the views.

## Publishing Reminder
Power BI dashboards built on these views should remain aggregated and non-sensitive because Publish-to-web links are treated as public-link risk in CROSS.
