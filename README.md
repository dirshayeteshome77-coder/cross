# CROSS — Central Repository for Organized Stories & Support

CROSS is a single-user internal web application for evidence capture, synthesis, and quarterly narrative reporting, backed by Supabase (SQL + Storage).

## Tech stack (strict)
- Web app (forms + UI)
- Supabase (SQL database + Storage)
- Power BI (Publish-to-web report embedded in `/app/analytics`)
- GitHub (repo)
- Vercel (deployment)

## Current state
The planned MVP slices are implemented through Slice 6, including:
- Supabase auth and protected app shell
- Evidence upload and note evidence capture
- Evidence library, detail editing, and verification queue
- Quarterly report drafts and HTML export
- Settings taxonomy CRUD plus fixed evidence-type reference
- Server-routed privileged writes and automated tests

## What’s in this repo
- `app/`, `components/`, `lib/` — Next.js App Router implementation for the CROSS MVP
- `docs/` — Product specs, QA, implementation notes, setup guidance, and the slice plan
- `db/` — schema, seed template, maintenance SQL, and incremental migrations for Supabase
- `supabase/` — Supabase setup orientation and project specification for the live environment
- `tests/` — Node-based parser and API route tests
- `e2e/` — Playwright smoke + North Star benchmark harness
- `.github/workflows/ci.yml` — CI gate running `npm run check`
- `.env.example` — environment variables for local dev and deployment

## Run locally
1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env.local` and fill values when they are available.
3. Start the app:
   `npm run dev`
4. Open `http://localhost:3000/signin`
5. Run the local regression gate before pushing:
   `npm run check`
6. Optional live readiness provisioning for a fresh Supabase project:
   `npm run reports:provision`
7. Optional browser smoke flow (requires seeded data + test user credentials):
   - install a Playwright-managed browser only when no local Edge/Chrome channel is available: `npm run test:e2e:install`
   - run smoke test: `npm run test:e2e:smoke`
   - run North Star benchmark: `npm run test:e2e:north-star`
   - run combined live signoff: `npm run test:e2e:signoff`
   - required env vars: `CROSS_E2E_EMAIL`, `CROSS_E2E_PASSWORD`
   - benchmark env vars: `CROSS_BENCHMARK_EXPECTED_TITLE` and optional benchmark filters in `.env.example`

`/signin` supports email/password sign-in only for the protected `/app/*` shell.

GitHub CI also runs `npm run check` on pushes and pull requests to `main`.

## Current routes
- `/signin`
- `/app/home`
- `/app/upload`
- `/app/library`
- `/app/library/[id]`
- `/app/verification`
- `/app/reports`
- `/app/reports/[id]`
- `/app/settings`
- `/app/analytics`

## Validation
- Local regression gate: `npm run check`
- Live report readiness provisioning: `npm run reports:provision`
- Optional live smoke flow: `npm run test:e2e:smoke`
- Optional North Star benchmark: `npm run test:e2e:north-star`
- Optional combined live signoff: `npm run test:e2e:signoff`
- GitHub CI runs `npm run check` on pushes and pull requests to `main`

## Next step
Set `NEXT_PUBLIC_POWERBI_EMBED_URL` when the approved Power BI iframe is ready, then authenticate Vercel and deploy. The Supabase schema/views, report draft flow, smoke flow, and North Star benchmark are already validated in the configured project.

North Star signoff execution is documented in `docs/15_NORTH_STAR_SIGNOFF.md`.

## Naming
From now on, the app is called **CROSS**.

Date: 2026-03-07
