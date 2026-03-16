# 15 — NORTH STAR SIGNOFF

Use this document to complete Phase 5 in `docs/14_NORTH_STAR_ENHANCEMENT_PLAN.md`.

## Goal
Confirm that CROSS now meets the North Star:

**Find verified impact evidence across all partners in under 2 minutes.**

## Preconditions
- Supabase schema and migrations are applied.
- Taxonomy data is seeded.
- At least one real benchmark evidence item exists and is already verified.
- A provisioned test user exists for email/password sign-in.
- `.env.local` includes:
  - `CROSS_E2E_EMAIL`
  - `CROSS_E2E_PASSWORD`
  - `CROSS_BENCHMARK_EXPECTED_TITLE`
- Optional benchmark narrowing vars can also be set:
  - `CROSS_BENCHMARK_QUERY`
  - `CROSS_BENCHMARK_QUARTER`
  - `CROSS_BENCHMARK_YEAR`
  - `CROSS_BENCHMARK_PARTNER_LABEL`
  - `CROSS_BENCHMARK_THEME_LABEL`
  - `CROSS_BENCHMARK_MAX_MS`

## Commands
1. Install the browser once if needed:
   `npm run test:e2e:install`
2. Run the local regression gate:
   `npm run check`
3. Run the live smoke flow:
   `npm run test:e2e:smoke`
4. Run the North Star benchmark:
   `npm run test:e2e:north-star`
5. Run combined signoff if you want one command:
   `npm run test:e2e:signoff`

## Live UAT checklist
- Sign in with the provisioned email/password user.
- Upload note evidence.
- Verify the new evidence from the verification queue.
- Open the Evidence Library and retrieve the verified evidence.
- Open the Home dashboard and confirm blocker/readiness metrics load.
- Create or open a report draft.
- Save the draft successfully.
- Confirm sign-out works.

## Benchmark setup guidance
- `CROSS_BENCHMARK_EXPECTED_TITLE` should be the exact title of a verified evidence item.
- `CROSS_BENCHMARK_QUERY` should be the realistic search phrase the user would type.
- Set quarter/year and optional partner/theme labels when you want to benchmark a real reporting-cycle retrieval path instead of a broad global search.
- The benchmark passes only when the verified target appears within `CROSS_BENCHMARK_MAX_MS` or the default `120000` ms.

The Playwright benchmark writes a `north-star-benchmark.json` attachment with:
- quarter/year
- partner/theme filter labels
- query
- expected title
- elapsed milliseconds
- max milliseconds
- pass/fail

## Signoff record
Fill this after the live run:

| Field | Value |
| --- | --- |
| Date | |
| Environment URL | |
| Quarter / Year | |
| Benchmark query | |
| Expected verified evidence title | |
| Smoke test result | |
| Benchmark elapsed ms | |
| Under 120000 ms? | |
| Home dashboard checked? | |
| Report draft save checked? | |
| Final signoff | |
| Notes | |
