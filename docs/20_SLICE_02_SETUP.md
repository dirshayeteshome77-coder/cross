# 20 — SLICE 02 SETUP

Use these steps before testing the Upload Evidence flow in CROSS.

## 1. Environment variables
Create `.env.local` in the repo root with:

```bash
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_POWERBI_EMBED_URL=
```

`SUPABASE_SERVICE_ROLE_KEY` is not required for Slice 2.

Note: CROSS quarters follow the reporting template: Q3 = Oct-Dec; Q4 = Jan-Mar (belongs to previous reporting year).

## 2. Apply the database schema
1. Open your Supabase project.
2. Go to SQL Editor.
3. Open `db/schema.sql` in this repo.
4. Run the full script so these tables exist:
   - `partners`
   - `themes`
   - `locations`
   - `program_types`
   - `report_sections`
   - `evidence_items`
   - `evidence_item_report_sections`
   - `report_drafts`

## 3. Create the Storage bucket
1. In Supabase, open Storage.
2. Create a bucket named `evidence`.
3. Keep the bucket available for uploads from the app.

## 4. Allow the app to read taxonomy tables and write uploads
Slice 2 still uses mock auth, so the browser runs with the Supabase anon key. For this MVP flow to work, the anon role must be able to:
- read `partners`, `themes`, `locations`, and `program_types`
- insert into `evidence_items`
- upload and delete objects in bucket `evidence`

If your project uses RLS or Storage policies, create temporary MVP policies that allow those anon operations for this single-user build. Run equivalent policies if you already have stricter rules in place.

Example SQL for MVP table access:

```sql
alter table partners enable row level security;
alter table themes enable row level security;
alter table locations enable row level security;
alter table program_types enable row level security;
alter table evidence_items enable row level security;

create policy "anon can read partners"
on partners for select to anon
using (active = true);

create policy "anon can read themes"
on themes for select to anon
using (active = true);

create policy "anon can read locations"
on locations for select to anon
using (active = true);

create policy "anon can read program types"
on program_types for select to anon
using (active = true);

create policy "anon can insert evidence items"
on evidence_items for insert to anon
with check (true);

create policy "anon can read evidence items"
on evidence_items for select to anon
using (true);
```

Example SQL for MVP Storage access:

```sql
create policy "anon can read evidence objects"
on storage.objects for select to anon
using (bucket_id = 'evidence');

create policy "anon can upload evidence objects"
on storage.objects for insert to anon
with check (bucket_id = 'evidence');

create policy "anon can delete evidence objects"
on storage.objects for delete to anon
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
- the anon client can upload to Storage and insert into `evidence_items`

If `partners` or `themes` are empty, CROSS will disable submit and show:
`No Partners/Themes found. Add seed rows in Supabase (or use Settings in Slice 7).`

## 7. Run the app
1. Run `npm install`
2. Run `npm run dev`
3. Open `http://localhost:3000/signin`
4. Sign in with the mock login
5. Navigate to `/app/upload`

## 8. What success looks like
After a successful upload:
- the file exists in Storage bucket `evidence`
- the object key follows:
  `evidence/{YYYY}/{Q#}/{partner_slug}/{evidence_id}/{original_filename}`
- a row exists in `evidence_items`
- `quarter` and `year` match the CROSS reporting definition, not calendar quarters

## 9. Troubleshooting
- Missing env vars:
  - confirm `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set in `.env.local`
- Taxonomy dropdowns empty:
  - run `db/seed_template.sql`
- Storage upload fails:
  - confirm bucket name is exactly `evidence`
  - confirm Storage policies allow anon upload
- SQL insert fails after upload:
  - confirm `evidence_items` exists and anon insert is allowed
  - CROSS will attempt to delete the uploaded file to avoid orphans
