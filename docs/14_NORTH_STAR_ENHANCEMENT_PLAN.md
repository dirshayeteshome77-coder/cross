# 14 — NORTH STAR ENHANCEMENT PLAN

## Purpose
This plan defines the post-MVP execution path for pushing CROSS from spec-complete MVP to its ultimate goal in `docs/00_GOLD_STANDARD_SPEC.md`:

**Find verified impact evidence across all partners in under 2 minutes.**

This plan stays inside the approved CROSS stack:
- Next.js
- Supabase SQL + Storage
- GitHub
- Vercel

No new external search service, analytics service, or AI service is introduced here.

## Goal-level gaps to close
The current MVP is workflow-complete, but the remaining goal-level gaps are:
- search is functional but still too literal for low-thousands scale
- the library is not optimized around verified-first retrieval
- report evidence selection can truncate at larger quarter scopes
- the home page does not yet operate as a reporting-readiness dashboard

## Success definition
This plan is complete when all of the following are true:
- Dirshaye can find verified evidence for a quarter, partner, or theme in under 2 minutes during live UAT.
- The Evidence Library ranks strong matches and verified evidence predictably.
- Report evidence selection does not hide valid scoped evidence because of client-side limits.
- The Home page shows operational evidence quality and reporting readiness status.
- `npm run check` remains green after each phase.

## Delivery model
Execute these as post-MVP phases, not new MVP slices.

## Phase 1 — Search foundation and ranking
**Goal**
- Make evidence retrieval stronger, safer, and more useful at low-thousands scale.

**Scope**
- Harden query parsing in library and verification search.
- Replace purely literal search behavior with stronger Postgres-backed search support.
- Add deterministic ranking that prioritizes:
  - verified evidence
  - stronger text matches
  - recent items

**Likely repo areas**
- `db/migrations/`
- `lib/evidence-search.ts`
- `lib/evidenceLibrary.ts`
- `components/verification-queue.tsx`
- `app/app/library/page.tsx`
- `tests/`

**Acceptance**
- Search terms with punctuation or special characters do not break retrieval.
- Title and keyword hits rank ahead of weak note-only matches.
- Verified matches rank ahead of unverified matches when relevance is otherwise similar.
- Library search still supports title, keywords, and notes.
- Regression gate stays green.

## Phase 2 — Verified-first retrieval workflow
**Goal**
- Make the default evidence-retrieval path closer to reporting intent.

**Scope**
- Add verified-first library presets and retrieval shortcuts.
- Reduce friction between Evidence Library and Verification Queue.
- Surface metadata-quality gaps that block evidence reuse.

**Likely repo areas**
- `app/app/library/page.tsx`
- `components/verification-queue.tsx`
- `components/evidence-detail-form.tsx`
- `app/app/home/page.tsx`

**Acceptance**
- The library can open in a verified-first mode without forcing manual filter setup each time.
- The user can switch quickly between:
  - verified evidence
  - unverified backlog
  - all evidence
- Evidence missing keywords or report-section mapping is easy to spot and fix.
- Verification backlog remains one click away from the main retrieval flow.

## Phase 3 — Scalable report evidence selection
**Goal**
- Ensure report drafting can handle larger quarterly evidence scopes without losing valid options.

**Scope**
- Remove the fixed evidence-scope truncation in report draft editing.
- Add paginated or incremental section evidence selection.
- Always retain already-selected evidence in the picker, even if it falls outside the current page.
- Prefer verified evidence in report selection UX while still allowing override.

**Likely repo areas**
- `components/report-draft-editor.tsx`
- `lib/report-evidence.ts`
- `lib/evidenceLibrary.ts`
- `app/api/reports/`
- `tests/`

**Acceptance**
- The report editor no longer relies on a fixed scope cap that can hide valid evidence.
- Section evidence pickers remain responsive for larger quarter scopes.
- Already-selected evidence always stays visible in the editor.
- The report editor still respects quarter/year, optional partner/theme filters, and report-section mapping.

## Phase 4 — Operational dashboard and reporting readiness
**Goal**
- Turn the Home page into an operational control surface for evidence quality and reporting readiness.

**Scope**
- Replace the mostly static status page with live operational metrics.
- Surface the highest-value readiness indicators for reporting work.

**Recommended dashboard blocks**
- verified evidence count for current quarter
- unverified backlog count
- evidence missing keywords
- evidence missing report-section mapping
- evidence by partner and theme for the selected quarter
- draft readiness snapshot for current reporting cycle
- quick actions into:
  - upload
  - library
  - verification
  - current-quarter draft

**Likely repo areas**
- `app/app/home/page.tsx`
- shared query helpers in `lib/`
- `tests/`

**Acceptance**
- The user can open Home and understand reporting readiness within 30 seconds.
- The dashboard highlights the biggest evidence-quality blockers first.
- Each dashboard metric links to the workflow needed to resolve it.

## Phase 5 — Benchmark, live validation, and signoff
**Goal**
- Confirm the app now meets the North Star in real use, not just in code.

**Scope**
- Run regression after each completed phase.
- Run live UAT on the real Supabase project.
- Measure the actual time needed to retrieve verified evidence.
- Record the final signoff outcome in a repeatable benchmark document.

**Acceptance**
- `npm run check` passes.
- Live UAT confirms sign-in, upload, search, verify, report selection, and dashboard flows.
- At least one timed retrieval exercise proves the user can find verified impact evidence across partners in under 2 minutes.

**Execution support**
- Live signoff workflow: `docs/15_NORTH_STAR_SIGNOFF.md`
- Smoke command: `npm run test:e2e:smoke`
- Benchmark command: `npm run test:e2e:north-star`
- Combined signoff command: `npm run test:e2e:signoff`

## Step-by-step workflow
Execute in this order.

1. Lock this plan as the canonical post-MVP path.
2. Implement Phase 1 database and query changes first.
3. Implement Phase 1 library ranking and search UX next.
4. Implement Phase 2 verified-first retrieval presets and quick actions.
5. Implement Phase 3 scalable report evidence selection.
6. Implement Phase 4 operational dashboard and readiness metrics.
7. Run `npm run check` after each phase.
8. Apply required schema changes in Supabase.
9. Run live UAT against the real project.
10. Record whether the North Star benchmark is met.

## Execution rule
Do not work on all phases at once.

Use this order:
1. Search
2. Verified-first retrieval
3. Report evidence scale
4. Dashboard
5. Live benchmark

Each phase should be completed, regression-tested, and reviewed before the next phase begins.
