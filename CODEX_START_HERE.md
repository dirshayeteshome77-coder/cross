# CODEX_START_HERE (Build Instructions)

This repo currently contains the **spec pack** and **starter database scripts** for CROSS.

## Before you code
1) Read `docs/00_GOLD_STANDARD_SPEC.md` end-to-end.
2) Confirm your Supabase project exists (SQL + Storage).
3) Decide your dev environment variables using `.env.example`.

## How we build (Slices)
We build in thin vertical slices. Do not jump ahead.

- Slice 0: Spec lock + schema finalization
- Slice 1: App shell + sign-in + left nav
- Slice 2: Evidence intake + Supabase Storage upload
- Slice 3: Evidence library + search + filters
- Slice 4: Evidence detail + verification queue
- Slice 5: Quarterly report builder (web-structured)
- Slice 6: Power BI views + Publish-to-web embed page
- Slice 7: Settings (taxonomy CRUD) + polish

## Codex/Cursor workflow
- Copy the relevant prompt from `prompts/`
- Paste into Codex/Cursor in VS Code
- Run and test locally
- Capture evidence (screenshots + notes)
- Iterate until the slice acceptance criteria are met

Start with: `prompts/Slice_01_App_Shell_and_Auth.md`.
