# 20 — SLICE 02 SETUP

Use these steps before testing the Upload Evidence flow in CROSS.

## 1. Environment variables
Create `.env.local` in the repo root with:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_POWERBI_EMBED_URL=your-power-bi-publish-to-web-iframe-url
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

`SUPABASE_SERVICE_ROLE_KEY` is required for server-side privileged write routes used by evidence upload/create, verification, evidence detail save, report draft create/save, and settings CRUD hardening.

Note: CROSS quarters follow the reporting template: Q3 = Oct-Dec; Q4 = Jan-Mar (belongs to previous reporting year).

## 2. Apply the database schema
1. Open your Supabase project.
2. Go to SQL Editor.
3. Run `db/schema.sql`.
4. Run all files in `db/migrations/` in filename order.
5. Run `db/views.sql` so Power BI can read the curated reporting views.
6. After the schema + migrations complete, these core tables must exist:
   - `partners`
   - `themes`
   - `locations`
   - `program_types`
   - `report_sections`
   - `evidence_items`
   - `evidence_item_report_sections`
   - `report_drafts`

## 2.5 Create a Supabase auth user
Because `/signin` supports Supabase auth:
1. Open your Supabase project.
2. Go to Authentication -> Users.
3. Create (or invite) the user account you will use for CROSS.
4. Confirm the account can sign in with email/password.

## 3. Create the Storage bucket
1. In Supabase, open Storage.
2. Create a bucket named `evidence`.
3. Keep the bucket available for uploads from the app.

## 4. Allow authenticated app access for reads and server-routed writes
CROSS now uses Supabase email/password auth for `/signin` and all `/app/*` routes.
For this flow to work with RLS enabled, the `authenticated` role must be able to:
- read `partners`, `themes`, `locations`, and `program_types`
- read `evidence_items` and `report_drafts`
- read objects in bucket `evidence`
- use authenticated bearer-token requests to Next.js API routes for writes (`/api/evidence/upload`, `/api/evidence/create`, `/api/evidence/[id]/detail`, `/api/evidence/[id]/verify`, `/api/reports/drafts`, `/api/reports/drafts/[id]`, `/api/settings/taxonomy`)

If you use the repo migration flow, `db/migrations/20260306_002_authenticated_rls_and_storage_policies.sql`
already applies the authenticated-role policies shown below and removes the common legacy anon policies.
For Settings CRUD and server-boundary hardening, also apply:
- `db/migrations/20260306_004_taxonomy_crud_policies.sql`
- `db/migrations/20260306_005_server_boundary_write_restrictions.sql`
- `db/migrations/20260306_006_report_and_evidence_write_boundary.sql`
- `db/migrations/20260306_007_storage_write_boundary.sql`

Example SQL for MVP table access:

```sql
alter table partners enable row level security;
alter table themes enable row level security;
alter table locations enable row level security;
alter table program_types enable row level security;
alter table evidence_items enable row level security;

create policy "authenticated can read partners"
on partners for select to authenticated
using (active = true);

create policy "authenticated can read themes"
on themes for select to authenticated
using (active = true);

create policy "authenticated can read locations"
on locations for select to authenticated
using (active = true);

create policy "authenticated can read program types"
on program_types for select to authenticated
using (active = true);

create policy "authenticated can read evidence items"
on evidence_items for select to authenticated
using (true);

create policy "authenticated can read report drafts"
on report_drafts for select to authenticated
using (true);
```

Example SQL for MVP Storage access:

```sql
create policy "authenticated can read evidence objects"
on storage.objects for select to authenticated
using (bucket_id = 'evidence');
```

## 5. Seed the taxonomy tables
1. Open `db/seed_template.sql`.
2. Replace the placeholder partner names with real partner names before running it.
3. Run the script in the Supabase SQL Editor.

The seed template includes starter rows for:
- `partners`
- `themes`
- `program_types`
- `report_sections`

`locations` can stay empty for Slice 2 because the field is optional.

## 6. Verify the minimum data exists
Before opening `/app/upload`, confirm:
- `partners` has at least 1 active row
- `themes` has at least 1 active row
- bucket `evidence` exists
- `vw_evidence_flat`, `vw_verification_summary`, and `vw_quarter_summary` exist
- the authenticated session can read app tables and open evidence files
- `SUPABASE_SERVICE_ROLE_KEY` is configured so API write routes can insert/update rows
- `NEXT_PUBLIC_POWERBI_EMBED_URL` is configured if `/app/analytics` must load the live Power BI report

If `partners` or `themes` are empty, CROSS will disable submit and show:
`No Partners/Themes found. Add seed rows in Supabase or create them in Settings.`

## 7. Run the app
1. Run `npm install`
2. Run `npm run dev`
3. Open `http://localhost:3000/signin`
4. Sign in with your Supabase email/password user
5. Navigate to `/app/upload`

## 8. What success looks like
After a successful upload:
- the file exists in Storage bucket `evidence`
- the object key follows:
  `evidence/{YYYY}/{Q#}/{partner_slug}/{evidence_id}/{original_filename}`
- a row exists in `evidence_items`
- `quarter` and `year` match the CROSS reporting definition, not calendar quarters

After a successful note save:
- no file is uploaded to Storage
- a row exists in `evidence_items` with `evidence_type='note'`
- storage metadata columns are null

## 9. Troubleshooting
- Missing env vars:
  - confirm `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set in `.env.local`
- Taxonomy dropdowns empty:
  - run `db/seed_template.sql`
- Storage upload fails:
  - confirm bucket name is exactly `evidence`
  - confirm migrations through `20260306_007` are applied
  - confirm `SUPABASE_SERVICE_ROLE_KEY` is set in `.env.local` for server API writes
  - confirm the request reaches `/api/evidence/upload` with bearer auth
- SQL insert fails after upload:
  - confirm `evidence_items` exists and migrations through `20260306_007` are applied
  - confirm `SUPABASE_SERVICE_ROLE_KEY` is set in `.env.local` for server API writes
  - confirm the request reaches `/api/evidence/upload` with bearer auth
  - CROSS will attempt to delete the uploaded file to avoid orphans
- Settings CRUD fails:
  - confirm `SUPABASE_SERVICE_ROLE_KEY` is set in `.env.local`
  - confirm migrations `20260306_004` and `20260306_005` are both applied
  - confirm requests are routed through app API endpoints with authenticated bearer token
- Note save fails:
  - confirm migration `20260306_003` is applied
  - confirm note records use null storage metadata fields
