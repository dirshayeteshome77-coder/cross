# 17 — FINAL COMPLETION WORK PLAN

## Purpose
This is the final step-by-step completion plan for CROSS.

It is fully aligned to:
- `docs/00_GOLD_STANDARD_SPEC.md`
- `docs/04_QA_ACCEPTANCE.md`
- `docs/10_IMPLEMENTATION_PLAN.md`
- `docs/14_NORTH_STAR_ENHANCEMENT_PLAN.md`
- `docs/15_NORTH_STAR_SIGNOFF.md`

Use this plan to finish CROSS without adding anything outside the approved scope.

## Scope rule
Do not add:
- Google OAuth
- self-serve sign-up
- multi-user roles
- Power BI
- external integrations
- AI services
- any new stack beyond Next.js, Supabase, GitHub, and Vercel

## Current status
Already complete in repo:
- MVP slices 0 through 6
- North Star enhancement phases 1 through 5 on the repo side
- local regression gate
- user training handbook and screenshots

Still missing:
- live Supabase completion
- live seeded data
- live UAT
- live North Star benchmark proof
- deployment signoff

## Final execution order
Follow these steps in order.

### Step 1 — Freeze scope to the spec
Goal:
- finish only what the spec requires

Actions:
1. Treat `docs/00_GOLD_STANDARD_SPEC.md` as the product source of truth.
2. Treat `docs/04_QA_ACCEPTANCE.md` as the completion checklist.
3. Do not introduce new features, integrations, or redesign work.

Done when:
- all remaining work is only setup, validation, training, and release work

### Step 2 — Prepare the live Supabase project
Goal:
- make the real environment match the repo schema and security model

Actions:
1. Apply `db/schema.sql`.
2. Apply all files in `db/migrations/` in order.
3. Confirm bucket `evidence` exists.
4. Confirm the app tables exist:
   - `evidence_items`
   - `partners`
   - `themes`
   - `locations`
   - `program_types`
   - `report_sections`
   - `evidence_item_report_sections`
   - `report_drafts`
5. Confirm Supabase REST exposes the `public` relations used by the app.
6. Confirm the auth model is email/password only.

Done when:
- the real Supabase project matches the schema and acceptance requirements

### Step 3 — Seed the live taxonomy data
Goal:
- make the app usable with real dropdown values

Actions:
1. Seed `partners`.
2. Seed `themes`.
3. Seed `locations` if needed.
4. Seed `program_types` if needed.
5. Seed `report_sections` in the correct order.
6. Confirm all seeded values appear in Settings and form dropdowns.

Done when:
- Upload, Library filters, Report Builder, and Settings all have real selectable data

### Step 4 — Provision the live app user
Goal:
- make sign-in work in the real environment

Actions:
1. Create or confirm the provisioned Supabase email/password user.
2. Confirm sign-in works on `/signin`.
3. Confirm unauthenticated users cannot access `/app/*`.
4. Confirm sign-out returns to `/signin`.

Done when:
- authentication matches the MVP spec in the live app

### Step 5 — Validate the evidence flow live
Goal:
- prove the main evidence workflow works end to end

Actions:
1. Sign in.
2. Upload one file-backed evidence item.
3. Upload one note-only evidence item.
4. Confirm both save successfully.
5. Confirm file-backed evidence opens/downloads correctly.
6. Confirm event date derives the correct quarter/year.
7. Confirm metadata edits save correctly.
8. Add keywords.
9. Add report-section mapping.
10. Confirm the Library can find the item by title, keywords, and notes.

Done when:
- the evidence capture and retrieval flow works live end to end

### Step 6 — Validate the verification flow live
Goal:
- prove evidence can move from unverified to verified correctly

Actions:
1. Open `/app/verification`.
2. Confirm only unverified items appear.
3. Mark an item verified.
4. Add an optional verification note.
5. Confirm the item disappears from the queue.
6. Confirm the Library now shows the item as verified.

Done when:
- verification behaves exactly as required by the acceptance checklist

### Step 7 — Validate the report builder live
Goal:
- prove quarterly reporting works with live data

Actions:
1. Open `/app/reports`.
2. Create a new report draft.
3. Confirm quarter/year and filters load.
4. Complete sample content across the report sections.
5. Attach evidence through the section pickers.
6. Save the draft.
7. Reopen the draft and confirm data persisted.
8. Use “View Evidence Used”.
9. Export the draft as HTML.

Done when:
- report drafting and export work with real data

### Step 8 — Validate Settings live
Goal:
- prove taxonomy management works in the real environment

Actions:
1. Open `/app/settings`.
2. Add a test partner.
3. Edit the partner.
4. Deactivate the partner.
5. Repeat the same type of check for:
   - themes
   - locations
   - program types
   - report sections
6. Confirm evidence types appear as reference only and are not CRUD-managed.

Done when:
- Settings works exactly as defined in the spec

### Step 9 — Run the required regression commands
Goal:
- confirm the local and browser gates are clean

Actions:
1. Run `npm run check`.
2. Run `npm run test:e2e:smoke` with configured credentials.
3. Confirm smoke flow covers:
   - sign-in
   - home dashboard load
   - upload
   - verify
   - report draft save
   - sign-out

Done when:
- the acceptance regression checklist is satisfied

### Step 10 — Run live UAT against the spec
Goal:
- confirm the real app matches the acceptance checklist

Actions:
1. Walk through `docs/04_QA_ACCEPTANCE.md` line by line.
2. Mark each acceptance item as:
   - pass
   - fail
   - blocked
3. Fix any live configuration or data issue that causes a fail.
4. Repeat until all required items pass.

Done when:
- the live system passes the spec acceptance checklist

### Step 11 — Run the North Star benchmark
Goal:
- prove CROSS meets its ultimate goal in real use

Actions:
1. Set:
   - `CROSS_E2E_EMAIL`
   - `CROSS_E2E_PASSWORD`
   - `CROSS_BENCHMARK_EXPECTED_TITLE`
2. Add optional benchmark filters if needed:
   - `CROSS_BENCHMARK_QUERY`
   - `CROSS_BENCHMARK_QUARTER`
   - `CROSS_BENCHMARK_YEAR`
   - `CROSS_BENCHMARK_PARTNER_LABEL`
   - `CROSS_BENCHMARK_THEME_LABEL`
   - `CROSS_BENCHMARK_MAX_MS`
3. Run `npm run test:e2e:north-star`.
4. Review the benchmark attachment output.
5. Confirm verified evidence is found in under 120000 ms.

Done when:
- the app proves the North Star metric live

### Step 12 — Complete training and rollout readiness
Goal:
- make the app usable for day-to-day work, not just technically complete

Actions:
1. Use `docs/16_TRAINING_HANDBOOK.md` as the user training guide.
2. Use the screenshots in `docs/assets/training-handbook/` during onboarding.
3. Make sure the user knows the daily workflow:
   - sign in
   - check Home
   - upload
   - improve metadata
   - verify
   - find evidence
   - update the report
4. Make sure taxonomy ownership is clear so list values stay clean.

Done when:
- the user can operate CROSS consistently without technical support

### Step 13 — Record final signoff
Goal:
- close the project with a documented completion record

Actions:
1. Open `docs/15_NORTH_STAR_SIGNOFF.md`.
2. Fill the signoff record table.
3. Record:
   - environment URL
   - benchmark query
   - expected evidence title
   - smoke result
   - benchmark elapsed time
   - final signoff status
4. Treat the project as complete only after this record is filled.

Done when:
- there is a written final signoff record for CROSS

## Practical completion checklist
This is the shortest possible finish path:

1. Apply schema and migrations in Supabase.
2. Seed taxonomy data.
3. Confirm email/password sign-in works.
4. Confirm upload works.
5. Confirm Library search and filters work.
6. Confirm verification works.
7. Confirm report draft save/export works.
8. Confirm Settings CRUD works.
9. Run `npm run check`.
10. Run `npm run test:e2e:smoke`.
11. Run `npm run test:e2e:north-star`.
12. Fill `docs/15_NORTH_STAR_SIGNOFF.md`.

## Final definition of complete
CROSS is fully complete only when all of these are true:
- the live app matches `docs/00_GOLD_STANDARD_SPEC.md`
- the live app passes `docs/04_QA_ACCEPTANCE.md`
- `npm run check` passes
- live smoke test passes
- the North Star benchmark passes
- the signoff record is filled
