# Slice 01 — App Shell + Sign-in + Left Navigation (Codex Prompt)

## Goal
Create the initial web app skeleton for CROSS with:
- Sign-in page (email/password UI)
- App shell layout with left-side navigation menu
- Placeholder pages for each menu item
- Supabase client wiring using env vars (no database writes yet)

## Constraints
- Use ONLY the approved stack (web app + Supabase + GitHub + Vercel).
- Do not add third-party UI libraries unless already part of your chosen default framework.
- Keep pages simple and clean.

## Deliverables
- Project initializes and runs locally.
- `/signin` route with sign-in form.
- Protected app area with left nav:
  Home, Upload Evidence, Evidence Library, Verification, Quarterly Report Builder, Analytics, Settings
- Placeholder content on each page.
- Read env vars from `.env.local` (based on `.env.example`).

## Acceptance criteria
- `npm run dev` starts without errors.
- Navigation works.
- Sign-in page renders properly.
- After a mock “sign-in” (temporary), app shell is visible.

## Notes
Actual Supabase auth wiring can be added in Slice 02 if you prefer.
