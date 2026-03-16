# 23 - End-to-End User Journey (CROSS)

Date: 2026-03-15

This document explains, in plain language, how CROSS is meant to be used from start to finish:
data collection -> evidence library -> verification -> quarterly report -> analysis.

## The Value (What CROSS Replaces)

Without CROSS:
- evidence is scattered (photos, PDFs, Excel, emails, notes)
- the same evidence is re-found and re-explained every quarter
- reporting becomes a last-minute hunt, not a structured workflow

With CROSS:
- every evidence item becomes a searchable record with consistent tags
- verification and report-section mapping make retrieval fast and confident
- the quarterly report becomes a structured draft you can save, improve, and export
- analysis is produced through Power BI reading Supabase views (CROSS embeds the approved report)

## Key Concepts You Need Once

1. Evidence item
An evidence item is one record in the library (a file or a note) plus its metadata:
Title, Partner, Theme, Event Date, derived Quarter/Year, optional Keywords, Notes, optional Location and Program Type.

2. Verified vs Unverified
Verified means you have reviewed the evidence and trust it enough to reuse for reporting.

3. Report-section mapping
Mapping evidence to report sections is how CROSS can "suggest" evidence when you write the quarterly report.
If you do not map evidence, report writing becomes manual searching again.

4. CROSS reporting quarters (important)
These quarters follow the reporting template:
- Q1 = Apr-Jun (same calendar year)
- Q2 = Jul-Sep (same calendar year)
- Q3 = Oct-Dec (same calendar year)
- Q4 = Jan-Mar, but it belongs to the previous reporting year

Example:
- 2026-03-15 is Q4 of reporting year 2025
- the upcoming quarter after that is Q1 of reporting year 2026

## Left Menu User Journey (Start to Finish)

### 0) Sign in (entry to everything)
What you do:
1. Open `/signin`
2. Enter email + password

What CROSS does:
- uses Supabase Auth session login
- protects every `/app/*` route

Working status:
- Works, as long as your Supabase project has an Auth user created for you.

### 1) Home (your weekly control panel)
Menu: `Home`

What you do:
1. Pick the reporting `Quarter` and `Year` you are focusing on.
2. Read the "Blockers" cards and clear the biggest problems first.
3. Use "Quick actions" to jump into Upload, Verification, Library, or the current draft.

What CROSS does:
- summarizes evidence for the selected cycle
- counts verification and quality blockers (unverified, missing keywords, unmapped report sections)
- shows your latest draft progress for that cycle

Working status:
- Works.

### 2) Settings (first-time setup, then monthly maintenance)
Menu: `Settings`

What you do:
1. Add or update Partners and Themes (required to upload evidence).
2. Optionally add Locations and Program Types (optional tagging).
3. Review Report Sections (these are the fixed reporting template sections).

What CROSS does:
- keeps dropdowns consistent across Upload, Library filters, and Report Builder scopes

Working status:
- Works.

### 3) Upload Evidence (data collection)
Menu: `Upload Evidence`

What you do:
1. Enter Title.
2. Choose Partner and Theme (required).
3. (Optional) pick Location and Program Type.
4. Choose Evidence Type:
   - Photo / PDF / DOCX / XLSX: attach a file
   - Note: no file
5. Set Event Date.
6. Add Keywords (recommended) and Narrative Notes (recommended).
7. Click `Save evidence`.

What CROSS does:
- derives Quarter and Reporting Year from Event Date
- validates that required fields and file types are correct
- uploads file evidence into Supabase Storage (bucket `evidence`) using the path convention
- writes the evidence record into the `evidence_items` table

Working status:
- Works.
Common reason it feels "blocked":
- If Partners/Themes are empty, CROSS disables saving until you add them in Settings.

### 4) Evidence Library (find, filter, and reuse)
Menu: `Evidence Library`

What you do:
1. Search by title, keywords, notes, or report section names.
2. Filter by Partner, Theme, Location, Program Type, Quarter, Year, Evidence Type, Verified, and Report Section.
3. Use the Quality filter when you want to clean your dataset:
   - Missing keywords
   - Unmapped report sections
4. Click `Open detail` to edit the record.
5. Use Open/Download to access stored files when present.

What CROSS does:
- reads from `vw_evidence_flat` (flattened read model) and shows one row per evidence item
- supports fast retrieval for the North Star metric (find verified evidence quickly)

Working status:
- Works.

### 5) Evidence Detail (make evidence report-ready)
Route: from Library or Verification, open `/app/library/[id]`

What you do:
1. Fix metadata (title, partner/theme, event date, keywords, notes).
2. Add or correct report-section mapping (multi-select).
3. Preview/open/download files (preview supported for photos and PDFs).
4. Mark Verified when ready, optionally add a verification note.
5. Click `Save changes`.

What CROSS does:
- updates the evidence record
- updates report-section mapping rows in `evidence_item_report_sections`
- generates signed URLs for file preview/open/download (no public buckets)

Working status:
- Works.

### 6) Verification (clear backlog quickly)
Menu: `Verification`

What you do:
1. Use filters and search to find unverified evidence for your cycle.
2. Add an optional verification note (per row).
3. Click `Mark verified`.
4. Use `Open detail` if you need to fix mapping/metadata before verifying.

What CROSS does:
- lists only unverified items
- records verification timestamp and note

Working status:
- Works.

### 7) Quarterly Report Builder (generate the next quarter report)
Menu: `Quarterly Report Builder`

What you do:
1. Click the button to create/open the upcoming quarter draft (example: `Q1 2026`).
2. In the draft:
   - confirm quarter + reporting year
   - confirm date range
   - optionally scope to specific partner(s) and theme(s)
3. Write narrative per section using the structured template.
4. Attach evidence to each section (this is where report-section mapping helps).
5. Click `Save draft` often.
6. Click `View evidence used` to review what is attached.
7. Click `Export HTML` to generate a usable export.

What CROSS does:
- stores draft header filters in `report_drafts.filters_json`
- stores structured content in `report_drafts.content_json`
- uses your date range + scope + mapping to keep evidence suggestions relevant

Working status:
- Works.

### 8) Analytics (rich insights)
Menu: `Analytics`

What you do:
1. Open the Analytics page to see an in-app dashboard for the selected quarter/year.
2. Use the KPIs and breakdowns to decide what to clean up next:
   - verification backlog
   - missing keywords
   - missing report-section mapping
3. Click the built-in links to jump directly into Library or Verification and fix the gaps.

What CROSS does:
- reads directly from Supabase SQL + the `vw_*` views
- calculates a report-health score and shows partner/theme breakdowns without external tooling

Working status:
- Works (no Power BI setup required).

## Daily/Weekly Operating Rhythm (How You Get Maximum Value)

Daily or weekly:
1. Upload evidence as it happens (Upload Evidence).
2. Add keywords and a short narrative note while the context is fresh.
3. Map the evidence to the report section immediately (Evidence Detail).

Weekly:
1. Clear unverified backlog (Verification).
2. Use the Library quality filter to fix missing keywords and unmapped items.

End of quarter:
1. Open the upcoming quarter draft (Quarterly Report Builder).
2. Scope to partner/theme if needed.
3. Use section evidence pickers to reuse mapped, verified evidence.
4. Export and submit.
