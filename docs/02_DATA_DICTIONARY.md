# 02 — DATA DICTIONARY (v1)
This is the initial data dictionary for CROSS. Update as you finalize the Supabase schema.

## Reference tables
### partners
- id (uuid, PK)
- name (text, unique)
- active (bool)
- created_at (timestamptz)

### themes
- id, name, active, created_at

### locations
- id, name, parent_id (nullable, for hierarchy), active, created_at

### program_types
- id, name, active, created_at

### report_sections
- id, name, active, sort_order (int), created_at

## Core table
### evidence_items
- id (uuid, PK)
- title (text, required)
- keywords (text, optional; free-text or comma-separated search terms)
- notes (text, optional)
- search_document (tsvector, generated internal search index over title/keywords/notes)
- partner_id (uuid, FK partners, required)
- theme_id (uuid, FK themes, required)
- location_id (uuid, FK locations, optional)
- program_type_id (uuid, FK program_types, optional)
- evidence_type (text enum: photo|pdf|docx|xlsx|note, required)
- event_date (date, required)
- quarter (text like 'Q1'..'Q4', derived)
- year (int, derived)
- verified (bool, default false)
- verified_at (timestamptz, nullable)
- verification_note (text, nullable)
- storage_bucket (text, required when file)
- storage_path (text, required when file)
- original_filename (text)
- file_mime_type (text)
- file_size (int)
- created_at (timestamptz)
- updated_at (timestamptz)

## Join table
### evidence_item_report_sections
- evidence_item_id (uuid, FK evidence_items)
- report_section_id (uuid, FK report_sections)
- PK (evidence_item_id, report_section_id)

## Reporting drafts (optional MVP)
### report_drafts
- id (uuid, PK)
- quarter (text)
- year (int)
- filters_json (jsonb)
- content_json (jsonb) OR store per-section in report_draft_sections
- created_at, updated_at
