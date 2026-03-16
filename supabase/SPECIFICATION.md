# Supabase Specification

## Purpose

Supabase is the system of record for CROSS.

It provides:

- authentication
- PostgreSQL storage for structured app data
- Storage bucket support for uploaded evidence files
- SQL views consumed by Power BI

## Product Boundary

Supabase must support the approved CROSS MVP only.

Included:

- email/password authentication
- evidence metadata storage
- evidence file storage
- verification state
- report drafts
- taxonomy management data
- analytics-facing SQL views

Excluded:

- self-serve sign-up
- multi-user role design beyond the approved authenticated/service-role boundary
- external sync pipelines as a required part of the MVP
- a second analytics engine inside the app

## Required Supabase Assets

### Authentication

- Supabase Auth enabled for email/password sign-in
- at least one provisioned user for the CROSS operator

### Database Tables

- `partners`
- `themes`
- `locations`
- `program_types`
- `report_sections`
- `evidence_items`
- `evidence_item_report_sections`
- `report_drafts`
- `evidence_import_log`

### Storage

- bucket: `evidence`

### Analytics Views

- `vw_evidence_flat`
- `vw_verification_summary`
- `vw_quarter_summary`

## Data Contract

### Evidence Capture

Each evidence item must support:

- title
- keywords
- notes
- partner
- theme
- optional location
- optional program type
- evidence type
- event date
- derived quarter
- derived year
- verification state
- storage metadata for file-backed evidence

### Evidence Types

Allowed values:

- `photo`
- `pdf`
- `docx`
- `xlsx`
- `note`

Rules:

- file-backed evidence requires storage metadata
- `note` evidence must not create storage metadata

### Reporting Relationship

Evidence can map to many report sections through:

- `evidence_item_report_sections`

Report drafts must persist:

- selected quarter
- selected year
- applied filters
- structured draft content

## Security Contract

### Browser Access

Authenticated browser sessions must be able to:

- read active taxonomy tables
- read evidence items
- read evidence mappings
- read report drafts
- read files in the `evidence` bucket

### Server Boundary

Privileged writes must flow through the Next.js server layer using:

- `SUPABASE_SERVICE_ROLE_KEY`

This boundary is required for:

- evidence create/upload
- evidence detail updates
- verification actions
- report draft writes
- taxonomy CRUD
- storage writes/removals

## Analytics Contract

Supabase exposes curated SQL views that support both in-app dashboards and optional external BI tooling.

The views must support:

- one-row-per-evidence analysis
- verification KPI rollups
- quarter/category summaries

## Setup Contract

For a fresh Supabase project:

1. Run `db/bootstrap.sql`.
2. Create the CROSS auth user.
3. Seed taxonomy data.
4. Confirm app env vars are configured.
5. Verify sign-in, upload, search, verification, and report draft save.

If using the incremental flow instead of the bootstrap:

1. Run `db/schema.sql`.
2. Run all files in `db/migrations/` in filename order.
3. Run `db/views.sql`.
4. Run `db/seed_template.sql` after replacing placeholder partner names.

## Acceptance Criteria

Supabase is correctly configured when:

- `/signin` works with the provisioned user
- `/app/upload` can save both file-backed and note evidence
- `/app/library` can search by title, keywords, and notes
- `/app/verification` shows unverified evidence and can verify it
- `/app/reports` can create, save, reopen, and export drafts
- `/app/settings` can manage taxonomy values
- `/app/analytics` can display the approved Power BI report when configured

## Repo Mapping

Supabase-related repo locations:

- `lib/supabase/client.ts`
- `lib/supabase/server.ts`
- `lib/supabase/types.ts`
- `db/bootstrap.sql`
- `db/schema.sql`
- `db/migrations/`
- `db/views.sql`
- `db/seed_template.sql`
