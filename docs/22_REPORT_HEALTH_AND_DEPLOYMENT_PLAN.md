# 22 - REPORT HEALTH AND DEPLOYMENT PLAN

Date of execution: 2026-03-15

## Executive Summary

The CROSS codebase is healthy.

The live reporting environment is healthy for quarterly report generation.

Current report-health score from `npm run health:report`: **100/100** (`healthy`)

As of March 15, 2026, the current reporting cycle is `Q4 2025` and the upcoming reporting cycle is `Q1 2026`. CROSS now has a live initialized draft for `Q1 2026`, a verified benchmark evidence record, working schema/views in Supabase, and passing smoke plus North Star browser checks.

## What Was Executed

The following checks were executed:

1. `npm run check`
2. live Supabase schema/view bootstrap and PostgREST verification
3. taxonomy seed for live partners/themes
4. `npm run reports:provision`
5. `npm run health:report`
6. `npm run test:e2e:smoke`
7. `npm run test:e2e:north-star`

## Current Health Assessment

### 1. Repo / application health

Status: healthy

Evidence:

- local lint passes
- local tests pass
- dependency audit is clean
- production build passes in a clean temp workspace
- report-builder routes and API routes are present
- report export logic is covered by tests

### 2. Live report data health

Status: healthy for report generation

Findings from the live Supabase audit:

- `report_sections`, `partners`, `themes`, `program_types`, `locations`, `evidence_items`, and `report_drafts` are visible in PostgREST
- `vw_evidence_flat`, `vw_verification_summary`, and `vw_quarter_summary` are queryable
- bucket `evidence` exists
- 1 verified benchmark evidence item exists
- 1 initialized `Q1 2026` report draft exists

Interpretation:

- the report builder has the live Supabase backbone it needs
- the upcoming quarter draft path is provisioned and usable
- the in-app analytics dashboard works without an external Power BI dependency

### 3. Analytics health

Status: healthy

Findings:

- analytics SQL views are exposed in the live Supabase project
- `/app/analytics` renders an in-app analytics dashboard directly from Supabase

### 4. End-to-end readiness

Status: healthy

Findings:

- smoke flow: passed
- North Star benchmark: passed
- the smoke test now signs in, creates note evidence, verifies it, opens the report builder, and saves a draft
- the benchmark retrieves verified evidence within the configured time budget

### 5. Deployment readiness

Status: partially ready

Findings:

- the app builds successfully
- live Supabase is ready for report generation
- Vercel deployment execution still depends on Vercel credentials on this machine

Interpretation:

- deployment packaging is ready
- live deployment is blocked only by Vercel authentication and the optional Power BI embed URL

### 6. Re-run command

Use these any time you want the latest live readiness snapshot:

`npm run reports:provision`
`npm run health:report`
`npm run test:e2e:smoke`
`npm run test:e2e:north-star`

## Deployment Plan

| Step | Action | Status | Notes |
| --- | --- | --- | --- |
| 1 | Validate repo health with `npm run check` | Done | Passed |
| 2 | Apply schema, RLS, storage, and analytics views in Supabase | Done | Bootstrap applied and PostgREST verified |
| 3 | Confirm evidence bucket exists | Done | Passed |
| 4 | Seed required partner/theme taxonomy | Done | 4 partners and 3 themes seeded |
| 5 | Provision smoke credentials and benchmark target | Done | Dedicated auth user and benchmark evidence created |
| 6 | Provision the upcoming quarter draft | Done | `Q1 2026` draft created |
| 7 | Run live smoke test | Done | Passed |
| 8 | Run live North Star benchmark | Done | Passed |
| 9 | (Optional) Configure external BI embed | Optional | Not required for CROSS dashboards |
| 10 | Configure Vercel project env vars | Remaining | Requires Vercel authentication |
| 11 | Run production deployment | Remaining | Requires Vercel authentication |

## What Was Completed In This Execution

- verified the repo builds and passes tests
- verified the live Supabase schema and analytics views are exposed
- verified the `evidence` bucket exists
- provisioned a dedicated smoke-test auth user
- provisioned verified benchmark evidence for library retrieval and report readiness
- provisioned an initialized report draft for the upcoming quarter `Q1 2026`
- passed the smoke flow and North Star benchmark
- verified Vercel deployment cannot proceed on this machine without credentials

## Immediate Next Execution Path

To finish deployment, the next concrete steps are:

1. authenticate Vercel with `vercel login` or provide `VERCEL_TOKEN`
2. deploy
3. run live post-deploy smoke as a final signoff

## Bottom Line

The app itself is healthy.

The live report environment can now generate the upcoming quarter report in CROSS.

The only remaining incomplete area is Vercel deployment authentication.
