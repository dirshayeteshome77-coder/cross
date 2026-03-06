# 00 — GOLD STANDARD SPECIFICATION (FINAL)
## CROSS — Central Repository for Organized Stories & Support

> **Purpose (plain language):** CROSS is a secure, single-user web application for Dirshaye (PVSA) that centralizes evidence (photos, Excel, Word/PDF, notes), structures it via metadata tagging, supports verification, accelerates quarterly narrative reporting, and embeds Power BI analytics sourced from Supabase.

---

## 1) Vision, scope, and success definition

### Product vision
A single-user internal tool that turns scattered evidence into a structured, searchable library and a quarterly reporting workspace.

### Problem statement
Evidence is fragmented across file types and storage locations, making qualitative synthesis slow and inconsistent—especially during reporting. CROSS centralizes, structures, and surfaces evidence quickly.

### North Star metric
**Find verified impact evidence across all partners in under 2 minutes.**

### In scope
- Web-based evidence intake forms (upload + metadata + notes).
- Supabase SQL database as system of record.
- Supabase Storage for evidence files (**Option A locked**).
- Evidence Library (search/filter) + evidence detail view.
- Verification workflow (“Verified by human”).
- Quarterly Narrative Report Builder (web-structured) aligned to the provided quarterly template.
- Power BI analytics:
  - Power BI connects to Supabase SQL (outside the app).
  - Power BI dashboards/reports embedded in the app via **Publish-to-web iframe** (accepted risk).
- Settings to manage dropdown lists (partners/themes/locations/program types/report sections).

### Out of scope
- Multi-user roles, complex authorization, and RLS architectures.
- External integrations (Email, Telegram, Kobo, SharePoint/Drive sync, etc.).
- Any additional tech stack beyond: Web app + Supabase + Power BI + GitHub + Vercel.
- AI services/APIs (unless explicitly approved later as a stack change).

### Assumptions & dependencies
- Single primary user (Dirshaye).
- Supabase project exists and is accessible.
- Power BI can connect to Supabase SQL and reports can be published to web.
- **Risk accepted:** Publish-to-web produces a shareable/public link.

### Definition of Done (global)
- End-to-end flows work: sign in → upload → tag → search/filter → verify → build quarterly draft → export.
- Power BI iframe loads inside the app and reflects Supabase data model.
- Spec, schema, and setup docs exist in-repo.

---

## 2) Users and operating context

### Primary user
- Dirshaye (PVSA)

### User jobs-to-be-done
- Capture evidence quickly with consistent tagging.
- Retrieve verified evidence fast for reporting.
- Synthesize narrative by quarter/partner/theme.
- Track verification readiness.
- Review analytics in Power BI embedded views.

---

## 3) Functional requirements (modules)

### A) Authentication (simple)
- Email + password sign-in.
- Full permissions after login (single-user).

### B) Evidence intake (web forms)
Evidence can be:
- Uploaded file: photo / PDF / Word / Excel
- Plain text note created inside app

Must:
- Enforce required metadata.
- Store the file in **Supabase Storage**.
- Store record + metadata in **Supabase SQL**.

### C) Evidence Library (search/filter)
- Search: title, keywords, narrative notes.
- Filters: partner, theme, location, program type, date range/quarter, evidence type, verified, report-section mapping.
- Sort: newest (MVP).

### D) Evidence Detail
- Preview/open/download.
- Edit metadata + notes.
- Verify toggle + timestamp + optional verification note.
- Report-section mapping (multi-select).

### E) Verification Queue
- List unverified items.
- Fast review + verify workflow.

### F) Quarterly Narrative Report Builder (web-structured)
Based on the uploaded quarterly report template.
- Report header: quarter selector, date range, optional scope filters (partner/theme), Save Draft, Export, View Evidence Used.
- Sections:
  1. Country Summary (External + Internal context) + evidence references.
  2. Tracking Indicators (editable table + evidence attachments).
  3. Special Projects (repeatable rows with links).
  4. Volunteers (completed mandates table + narrative blocks + evidence links).
  5. Actions linked to thematics (accordion cards per theme).
  6. Success Story (<=250 words, photo + caption, optional second story).
  7. Outcome Based Schedule update (checkbox + link optional).
  8. Challenges & mitigations (challenge+mitigation pairs + recommendations).
  9. Updates & next steps (last quarter priorities + next quarter priorities).

**MVP report generation logic (no external AI):**
- Pre-filled structured skeleton + suggested evidence lists based on filters + report-section mapping.
- User writes/edits narrative content in web form.

### G) Analytics (Power BI)
- Power BI connects to Supabase SQL (outside app).
- Power BI report is embedded via Publish-to-web iframe on the Analytics page.
- App stores embed URL in `NEXT_PUBLIC_POWERBI_EMBED_URL`.

### H) Settings (taxonomy management)
Manage dropdown lists:
- partners, themes, locations, program types, report sections, evidence types.

---

## 4) Non-functional requirements

- Performance: fast filtering/search for ~300 items (scale to low-thousands).
- Security: HTTPS (Vercel), secrets via env vars.
- Privacy: Publish-to-web is public; mitigate by limiting dashboards to aggregated/non-sensitive metrics.
- Reliability: clear error handling; no silent failures.
- Maintainability: documented schema, views, and slice workflow.

---

## 5) Navigation and IA

Left menu:
- Home
- Upload Evidence
- Evidence Library
- Verification
- Quarterly Report Builder
- Analytics (Power BI)
- Settings

---

## 6) Metadata structure (MVP)

### Required fields to save an evidence item
1) Title
2) Partner (dropdown)
3) Theme (dropdown)
4) Evidence type (photo/pdf/docx/xlsx/note)
5) Event date
6) Quarter + Year (derived from event date)

### Strongly recommended (MVP)
7) Location
8) Program type
9) Narrative note (2–4 lines)
10) Verified by human (checkbox)

### Reporting alignment (MVP+)
11) Report section mapping (multi-select):
- Country Summary — External
- Country Summary — Internal
- Tracking Indicators
- Special Projects
- Volunteers
- Actions linked to thematics
- Success Story
- Outcome Based Schedule
- Challenges & Mitigations
- Updates & Next Steps

---

## 7) Supabase data model (high level)

Tables:
- evidence_items
- partners, themes, locations, program_types, report_sections
- evidence_item_report_sections (join table)
- report_drafts (+ optional report_draft_sections)

Storage:
- Bucket: `evidence`
- Path convention:
  `evidence/{YYYY}/{Q#}/{partner_slug}/{evidence_id}/{original_filename}`

---

## 8) Power BI analytics spec (high level)

- Data source: Supabase SQL.
- Use curated SQL views for clean modeling:
  - vw_evidence_flat, vw_verification_summary, vw_quarter_summary
- Embed: Publish-to-web iframe inside app.

---

## 9) Slices and delivery plan

Slice 0: Spec lock + schema finalize + views draft
Slice 1: App shell + sign-in + left nav
Slice 2: Evidence intake + Supabase Storage upload
Slice 3: Evidence library + search + filters
Slice 4: Evidence detail + verification queue
Slice 5: Quarterly report builder (all sections)
Slice 6: Power BI views + publish-to-web embed page
Slice 7: Settings (taxonomy CRUD) + polish + docs

---

## 10) Risks (accepted)
- Publish-to-web link is shareable/public. Mitigate by aggregating and excluding sensitive details in dashboards.
