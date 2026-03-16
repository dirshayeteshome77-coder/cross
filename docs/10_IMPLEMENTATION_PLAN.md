# 10 — IMPLEMENTATION PLAN

## Delivery model
Build CROSS in thin vertical slices from Slice 0 through Slice 6. Keep the stack limited to Next.js, Supabase, Power BI, GitHub, and Vercel. Do not introduce extra services, databases, auth providers, analytics tools beyond the approved Power BI embed, or AI APIs.

## Phases overview

### Slice 0 — Spec lock and schema confirmation
**Goal**
- Confirm the spec pack, table design, storage bucket naming, and required environment variables before feature work deepens.

**Pages/routes**
- No new user-facing pages required.
- Repository artifacts only:
  - `docs/`
  - `db/schema.sql`

**Data flow**
- Supabase reads: none in app.
- Supabase writes: none in app.
- Local state: none beyond developer configuration.

**Acceptance checklist**
- Spec is locked to CROSS naming and approved stack only.
- `evidence_items`, taxonomy tables, join table, and reporting draft structure are agreed.
- `.env.example` reflects the public values the app will need.
- Regression baseline is documented before app features begin.

### Slice 1 — App shell and sign-in
**Goal**
- Ship the initial Next.js app shell with an email/password sign-in page, protected `/app/*` navigation, and placeholder module pages.

**Pages/routes**
- `/`
- `/signin`
- `/app/home`
- `/app/upload`
- `/app/library`
- `/app/verification`
- `/app/reports`
- `/app/settings`

**Data flow**
- Supabase reads:
  - auth session state only
- Supabase writes:
  - email/password sign-in request
- Local state:
  - Sign-in form state stays client-side only.
  - Environment readiness is read from `process.env` through `lib/env.ts`.

**Acceptance checklist**
- Sign-in works.
- `npm run dev` starts without errors.
- `/signin` renders a simple email/password sign-in UI.
- No self-serve sign-up or Google OAuth path exists in MVP.
- After sign-in, the app shell is visible.
- Left navigation is visible on all `/app/*` pages.
- Navigation works across all placeholder routes.
- Sign out clears the session and returns to `/signin`.
- No evidence upload or database write logic exists yet.

### Slice 2 — Evidence intake and storage upload
**Goal**
- Add evidence intake forms, Supabase Storage upload flow, and creation of `evidence_items` records with required metadata.

**Pages/routes**
- `/app/upload`
- Shared UI or modal helpers as needed for metadata selection and upload status

**Data flow**
- Supabase reads:
  - partners
  - themes
  - locations
  - program_types
  - report_sections
- Supabase writes:
  - storage upload to bucket `evidence`
  - insert into `evidence_items`
  - insert into `evidence_item_report_sections`
- Local state:
  - pending file selection
  - form validation state
  - upload progress/error state

**Acceptance checklist**
- Evidence upload works for: photo/pdf/docx/xlsx.
- Plain text note evidence can be created without a file, if included in the final UI for this slice.
- Uploaded files are stored in Supabase Storage and downloadable.
- Required metadata is enforced in the UI and by database constraints.
- Quarter and year are derived correctly from event date.
- Storage path follows the agreed convention.
- Clear success and error states are shown.
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload flow still works.

### Slice 3 — Evidence library and search
**Goal**
- Make stored evidence discoverable through list views, search, filters, and default sorting.

**Pages/routes**
- `/app/library`

**Data flow**
- Supabase reads:
  - `evidence_items`
  - joined taxonomy names, either through direct queries or a flattened query shape
- Supabase writes: optional filter state persistence only if needed later; otherwise none
- Local state:
  - search term
  - active filters
  - pagination or incremental loading state if added

**Acceptance checklist**
- Evidence Library search + filters return correct items.
- Search covers title, keywords, and narrative notes.
- Filters support partner, theme, location, program type, date range or quarter, evidence type, verified status, and report-section mapping.
- Newest-first sorting works by default.
- Empty, loading, and error states are clear.
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload + filters still work.

### Slice 4 — Evidence detail and verification queue
**Goal**
- Allow evidence review, metadata edits, report-section mapping, and verification workflow.

**Pages/routes**
- `/app/verification`
- `/app/library/[id]` or equivalent evidence detail route

**Data flow**
- Supabase reads:
  - single `evidence_items` records
  - joined taxonomy options
  - existing report-section mappings
- Supabase writes:
  - update `evidence_items`
  - update verification fields
  - upsert/delete `evidence_item_report_sections`
- Local state:
  - detail form values before save
  - verification queue filters
  - optimistic UI state for quick verification actions

**Acceptance checklist**
- Verification toggle persists and queue view works.
- Unverified items are easy to review in a dedicated queue.
- Evidence detail supports preview/open/download for file-backed records.
- Metadata edits save correctly.
- Verification timestamp and optional verification note persist.
- Report-section mapping persists as a multi-select relationship.
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload + filters still work.

### Slice 5 — Quarterly report builder
**Goal**
- Build the web-structured quarterly reporting workspace based on the approved nine-section template.

**Pages/routes**
- `/app/reports`
- Optional future route if drafts need a detail page:
  - `/app/reports/[id]`

**Data flow**
- Supabase reads:
  - filtered evidence items for evidence references
  - taxonomy data for scope filters
  - existing `report_drafts`
- Supabase writes:
  - insert/update `report_drafts`
  - optional per-section draft storage if the model expands later
- Local state:
  - in-progress section editing
  - selected evidence references
  - validation and save status

**Acceptance checklist**
- Quarterly Report Builder loads.
- Report header includes quarter selector, date range, optional partner/theme filters, and draft actions.
- All nine sections from `docs/01_QUARTERLY_REPORT_BUILDER.md` are represented in the web UI.
- Tracking Indicators uses structured table-style rows.
- Special Projects uses repeatable project rows.
- Volunteers supports a completed mandates table plus volunteer narrative blocks.
- Actions linked to thematics uses separate structured thematic sections.
- Challenges & mitigations supports structured challenge/mitigation pairs plus recommendations.
- Updates & next steps supports separate last-quarter and next-quarter bullet-style entries.
- Draft save works.
- Export output works in the agreed format.
- Users can view evidence used for a report.
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload + filters still work.

### Slice 6 — Settings, analytics embed, and polish
**Goal**
- Add taxonomy CRUD, the approved Power BI embed page, and final app polish without expanding beyond the approved stack.

**Pages/routes**
- `/app/settings`
- `/app/analytics`

**Data flow**
- Supabase reads:
  - partners
  - themes
  - locations
  - program_types
  - report_sections
- Supabase writes:
  - insert/update/deactivate taxonomy rows
- Local state:
  - form state for taxonomy edits
  - table or list sorting/filter state

**Acceptance checklist**
- Settings supports managing partners, themes, locations, program types, and report sections.
- Evidence types remain fixed schema-backed reference values and are not CRUD-managed in MVP.
- CRUD is simple, single-user, and does not introduce extra role logic.
- Validation prevents broken dropdown values.
- Analytics reads `NEXT_PUBLIC_POWERBI_EMBED_URL` and renders the approved Power BI Publish-to-web iframe.
- Analytics shows a clean missing-config state when the Power BI embed URL is absent or blank.
- Core flows still work end to end:
  - sign in
  - upload
  - tag
  - search/filter
  - verify
  - build quarterly draft
  - export
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload + filters still work.

## Exact route map
- `/` -> redirect to `/signin`
- `/signin` -> email/password sign-in UI only
- `/app/home` -> shell landing page and environment readiness overview
- `/app/upload` -> evidence intake and file upload workflow
- `/app/library` -> evidence search, filter, and browse list
- `/app/library/[id]` -> evidence detail, edit, preview, and report-section mapping
- `/app/verification` -> unverified evidence queue and quick review actions
- `/app/reports` -> quarterly report builder list or landing state
- `/app/reports/[id]` -> report draft editor if route-level draft editing is needed
- `/app/settings` -> taxonomy management
- `/app/analytics` -> Power BI Publish-to-web iframe only

## Data flow summary by concern

### Authentication
- Supabase-backed email/password sign-in only.
- Single-user access model.
- No Google OAuth or self-serve sign-up in MVP.

### Evidence files
- Upload selected in browser on `/app/upload`.
- File written to Supabase Storage bucket `evidence`.
- Storage path saved to `evidence_items`.
- Download/open handled from stored path metadata.

### Evidence metadata
- Form state managed locally during editing.
- On save, metadata written to `evidence_items`.
- Report-section mapping written to `evidence_item_report_sections`.

### Library and verification
- Reads come from Supabase SQL, ideally through a flattened query shape that minimizes client-side joins.
- Filters and search term stay in client state unless URL search params are introduced later.

### Quarterly reports
- Section editing state lives locally while drafting.
- Persisted draft state is written to `report_drafts.content_json`.
- Structure is locked by `docs/01_QUARTERLY_REPORT_BUILDER.md`.
- Evidence suggestions are read from filtered evidence records and linked as references.

## Environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
  - Required once Supabase client reads or writes begin.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - Required once browser-side Supabase access begins.
- `SUPABASE_SERVICE_ROLE_KEY`
  - Server-side only. Use only if a later slice truly requires secure server actions.
- `NEXT_PUBLIC_POWERBI_EMBED_URL`
  - Required for the `/app/analytics` Power BI Publish-to-web iframe.

## Open decisions and blockers
- None block Slice 1.
- Future integration work will require:
  - live Supabase project credentials
  - confirmation of any initial taxonomy seed values

These are prerequisites for later slices, not reasons to delay the current scaffold.

## Final signoff status
- Date: 2026-03-08
- Repo implementation is aligned to the locked MVP spec in `docs/00_GOLD_STANDARD_SPEC.md`, the canonical report builder structure in `docs/01_QUARTERLY_REPORT_BUILDER.md`, and the acceptance contract in `docs/04_QA_ACCEPTANCE.md`.
- Slice implementation is complete through Slice 6.
- Local regression gate passes with `npm run check`.
- Remaining completion work is environment-side only:
  - apply schema and migrations in the target Supabase project
  - apply `db/views.sql` in the target Supabase project
  - seed taxonomy data
  - publish the Power BI report and set `NEXT_PUBLIC_POWERBI_EMBED_URL`
  - verify auth, storage, RLS, and REST exposure in the live project
  - run end-to-end UAT before deployment

## Post-MVP path
- After MVP environment validation, continue with the North Star enhancement plan in `docs/14_NORTH_STAR_ENHANCEMENT_PLAN.md`.
- That plan is the canonical next-phase workflow for improving:
  - stronger search and ranking
  - verified-first retrieval
  - scalable report evidence selection
  - operational dashboard and reporting readiness
- Phase 5 live benchmark/signoff execution is documented in `docs/15_NORTH_STAR_SIGNOFF.md`.
- The final step-by-step project completion path is documented in `docs/17_FINAL_COMPLETION_WORK_PLAN.md`.
