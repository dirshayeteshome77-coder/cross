# Supabase Folder

This folder describes the Supabase side of CROSS.

It exists to make the project easier to hand off and easier to finish in a real Supabase environment without guessing where the database contract lives.

## What This Folder Is For

- quick orientation for the Supabase part of the app
- a stable project specification
- a pointer to the SQL source of truth already used by CROSS
- a practical checklist for live setup

## Source Of Truth

The SQL source of truth remains in the repo `db/` folder:

- `db/bootstrap.sql` - one-pass bootstrap for a fresh CROSS Supabase project
- `db/schema.sql` - baseline schema
- `db/migrations/` - incremental forward-only schema changes
- `db/views.sql` - analytics views for Power BI
- `db/seed_template.sql` - starter taxonomy seed

This `supabase/` folder is intentionally documentation-first so we do not create two separate migration trees that drift out of sync.

## Minimum Env Vars

The app expects:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional:

- `NEXT_PUBLIC_POWERBI_EMBED_URL`

## Live Setup Quick Start

1. Open the target Supabase project.
2. Run `db/bootstrap.sql` in the SQL Editor for a fresh setup.
3. Create the provisioned email/password user for CROSS sign-in.
4. Seed real partners, themes, and program types in Settings or by editing and running `db/seed_template.sql`.
5. Confirm bucket `evidence` exists.
6. Confirm the app can sign in, upload, verify, search, and save report drafts.

## What “Complete” Means For Supabase

The Supabase side is complete when all of these are true:

- tables and views exist
- the `evidence` bucket exists
- authenticated reads work for browser sessions
- server-side writes work with `SUPABASE_SERVICE_ROLE_KEY`
- taxonomy rows exist for form dropdowns
- at least one auth user can sign in successfully

## Related Docs

- `supabase/SPECIFICATION.md`
- `docs/20_SLICE_02_SETUP.md`
- `docs/17_FINAL_COMPLETION_WORK_PLAN.md`
- `docs/15_NORTH_STAR_SIGNOFF.md`
