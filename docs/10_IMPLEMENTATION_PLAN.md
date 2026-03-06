# 10 — IMPLEMENTATION PLAN

## Delivery model
Build CROSS in thin vertical slices from Slice 0 through Slice 7. Keep the stack limited to Next.js, Supabase, Power BI, GitHub, and Vercel. Do not introduce extra services, databases, auth providers, analytics tools, or AI APIs.

## Phases overview

### Slice 0 — Spec lock and schema confirmation
**Goal**
- Confirm the spec pack, table design, view design, storage bucket naming, and required environment variables before feature work deepens.

**Pages/routes**
- No new user-facing pages required.
- Repository artifacts only:
  - `docs/`
  - `db/schema.sql`
  - `db/views.sql`

**Data flow**
- Supabase reads: none in app.
- Supabase writes: none in app.
- Local state: none beyond developer configuration.

**Acceptance checklist**
- Spec is locked to CROSS naming and approved stack only.
- `evidence_items`, taxonomy tables, join table, and reporting draft structure are agreed.
- Power BI views are drafted for `vw_evidence_flat`, `vw_verification_summary`, and `vw_quarter_summary`.
- `.env.example` reflects the public values the app will need.
- Regression baseline is documented before app features begin.

### Slice 1 — App shell and sign-in
**Goal**
- Ship the initial Next.js app shell with a sign-in page, left navigation, mock protection for `/app/*`, and placeholder module pages.

**Pages/routes**
- `/`
- `/signin`
- `/app/home`
- `/app/upload`
- `/app/library`
- `/app/verification`
- `/app/reports`
- `/app/analytics`
- `/app/settings`

**Data flow**
- Supabase reads: none.
- Supabase writes: none.
- Local state:
  - `localStorage.cross_authed` controls temporary access to `/app/*`.
  - Sign-in form state stays client-side only.
  - Environment readiness is read from `process.env` through `lib/env.ts`.

**Acceptance checklist**
- Sign-in works.
- `npm run dev` starts without errors.
- `/signin` renders a simple email/password sign-in UI.
- After mock sign-in, the app shell is visible.
- Left navigation is visible on all `/app/*` pages.
- Navigation works across all placeholder routes.
- Sign out clears the mock session and returns to `/signin`.
- No evidence upload, database write, or Power BI iframe logic exists yet.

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
- Search covers title, keywords if added, and narrative notes.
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
- All nine sections from the reporting spec are represented in the web UI.
- Draft save works.
- Export output works in the agreed format.
- Users can view evidence used for a report.
- Regression checklist:
  - After schema change: app still reads/writes `evidence_items`.
  - After UI change: upload + filters still work.

### Slice 6 — Power BI views and analytics embed
**Goal**
- Finalize analytics-facing views in Supabase and embed the approved Power BI publish-to-web report inside CROSS.

**Pages/routes**
- `/app/analytics`

**Data flow**
- Supabase reads:
  - none directly in the app for analytics if Power BI is the only renderer
  - Power BI reads `vw_evidence_flat`, `vw_verification_summary`, and `vw_quarter_summary` outside the app
- Supabase writes: none in the app for this slice
- Local state:
  - iframe loading/error state

**Acceptance checklist**
- Analytics page loads the Power BI iframe.
- `NEXT_PUBLIC_POWERBI_EMBED_URL` is read safely from environment configuration.
- The embedded report renders within the app shell.
- Dashboards remain limited to aggregated or non-sensitive information due to publish-to-web risk.
- Regression checklist:
  - After view change: Power BI dataset refresh still succeeds.
  - After UI change: analytics page still loads.

### Slice 7 — Settings and polish
**Goal**
- Add taxonomy CRUD and final app polish without expanding beyond the approved stack.

**Pages/routes**
- `/app/settings`

**Data flow**
- Supabase reads:
  - partners
  - themes
  - locations
  - program_types
  - report_sections
  - evidence types if stored as taxonomy later
- Supabase writes:
  - insert/update/deactivate taxonomy rows
- Local state:
  - form state for taxonomy edits
  - table or list sorting/filter state

**Acceptance checklist**
- Settings supports managing partners, themes, locations, program types, report sections, and evidence types as approved.
- CRUD is simple, single-user, and does not introduce extra role logic.
- Validation prevents broken dropdown values.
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
  - After view change: Power BI dataset refresh still succeeds.
  - After UI change: upload + filters still work.

## Exact route map
- `/` -> redirect to `/signin`
- `/signin` -> email/password sign-in UI with temporary mock login for Slice 1
- `/app/home` -> shell landing page and environment readiness overview
- `/app/upload` -> evidence intake and file upload workflow
- `/app/library` -> evidence search, filter, and browse list
- `/app/library/[id]` -> evidence detail, edit, preview, and report-section mapping
- `/app/verification` -> unverified evidence queue and quick review actions
- `/app/reports` -> quarterly report builder list or landing state
- `/app/reports/[id]` -> report draft editor if route-level draft editing is needed
- `/app/analytics` -> Power BI iframe embed
- `/app/settings` -> taxonomy management

## Data flow summary by concern

### Authentication
- Slice 1: local browser state only using `localStorage.cross_authed`.
- Later target: Supabase-backed email/password sign-in UI, still within the single-user model and approved stack.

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
- Persisted draft state is written to `report_drafts`.
- Evidence suggestions are read from filtered evidence records and linked as references.

### Analytics
- Power BI reads Supabase SQL outside the app.
- The app only reads `NEXT_PUBLIC_POWERBI_EMBED_URL` and renders the iframe on `/app/analytics`.

## Environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
  - Required once Supabase client reads or writes begin.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - Required once browser-side Supabase access begins.
- `SUPABASE_SERVICE_ROLE_KEY`
  - Server-side only. Use only if a later slice truly requires secure server actions.
- `NEXT_PUBLIC_POWERBI_EMBED_URL`
  - Required once the analytics iframe is enabled.

## Open decisions and blockers
- None block Slice 1.
- Future integration work will require:
  - live Supabase project credentials
  - confirmation of any initial taxonomy seed values
  - a final Power BI publish-to-web URL

These are prerequisites for later slices, not reasons to delay the current scaffold.
