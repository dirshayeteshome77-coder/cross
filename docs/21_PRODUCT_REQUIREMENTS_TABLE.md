# 21 - PRODUCT REQUIREMENTS TABLE

## Product Definition

**Product name:** CROSS  
**Full name:** Central Repository for Organized Stories & Support

**Product purpose:**  
CROSS is a single-user internal web application that captures evidence, organizes it with structured metadata, supports human verification, and speeds up quarterly reporting.

**Primary user:**  
Dirshaye (PVSA)

**Core outcome:**  
Find verified impact evidence quickly and turn it into quarterly narrative reporting with less manual searching.

## Core Product Requirements

| Area | User Need | Required Inputs | System Must Do | Output / Success |
| --- | --- | --- | --- | --- |
| Authentication | Secure access to the workspace | Email and password | Allow sign-in with Supabase Auth only; no public self-sign-up | User can access protected `/app/*` routes |
| Data Capture | Save new evidence quickly and consistently | Title, partner, theme, evidence type, event date, and optionally file/notes | Accept file upload or note entry, validate required metadata, derive quarter/year, and save record | Evidence item exists in Supabase and is ready for search, review, and reporting |
| Storage | Keep uploaded evidence files organized | File for photo/pdf/docx/xlsx evidence | Save files in Supabase Storage bucket `evidence` using the project path convention | File is retrievable and linked to its evidence record |
| Taxonomy | Keep tagging options consistent | Partners, themes, locations, program types, report sections | Load active taxonomy values for forms and settings management | Users can tag evidence consistently |
| Evidence Library | Retrieve evidence fast | Search text and filter values | Support search across title, keywords, and notes; support filters for partner, theme, location, program type, quarter/year, evidence type, verified, and report sections | User can find the right evidence quickly |
| Evidence Detail | Refine and inspect saved evidence | Existing evidence record | Show metadata, notes, file access, report section mapping, and verification controls | User can update details and prepare evidence for reporting |
| Verification | Confirm evidence readiness | Unverified evidence items and review notes | Show unverified items, support verify action, store verification timestamp and optional note | Verified evidence is clearly distinguished from unverified evidence |
| Report Builder | Produce structured quarterly narratives | Quarter/year, optional partner/theme scope, linked evidence | Provide draft structure aligned to the quarterly template, save drafts, and support evidence-backed editing/export | Quarterly report draft is faster to assemble and easier to maintain |
| Analytics | Review trends and reporting summaries | Curated Supabase SQL views (`vw_*`) | Render an in-app dashboard for verification rates, mapping/keyword gaps, and cycle readiness; provide drilldowns into Library and Verification | Users can see report readiness insights in `/app/analytics` without external tooling |
| Settings | Maintain reference data without code changes | CRUD actions on taxonomy rows | Allow management of partners, themes, locations, program types, and report sections | Dropdowns and filters stay current |

## Data Capture Requirement Table

| Field | Required | Type | Capture Rule | Why It Matters | Used By |
| --- | --- | --- | --- | --- | --- |
| Title | Yes | Text | Must be entered before save | Gives the evidence a readable identity | Library, detail view, reporting, search |
| Keywords | No | Text | Free-text, commonly comma-separated | Improves findability | Search and later synthesis |
| Partner | Yes | Dropdown | Must be selected from active partners | Ties evidence to the implementing or reporting partner | Filters, reports, analytics |
| Theme | Yes | Dropdown | Must be selected from active themes | Tags evidence to a thematic area | Filters, reports, analytics |
| Evidence Type | Yes | Fixed enum | Must be one of `photo`, `pdf`, `docx`, `xlsx`, or `note` | Controls upload behavior and reporting classification | Capture, storage, analytics |
| Event Date | Yes | Date | Must be entered before save | Anchors evidence to the correct reporting period | Quarter/year derivation, analytics, reporting |
| Quarter | Derived | Text | Derived from event date using CROSS quarter rules | Standardizes reporting period assignment | Reporting, analytics, filters |
| Year | Derived | Number | Derived from event date using CROSS quarter rules | Keeps quarter reporting aligned to CROSS rules | Reporting, analytics, filters |
| File Upload | Required for file evidence only | File | Required for `photo`, `pdf`, `docx`, `xlsx`; not used for `note` | Preserves source evidence in storage | Detail view, library access, reporting support |
| Notes | No | Long text | Free-text narrative context | Adds human meaning and reporting context | Search, verification, reporting |
| Location | No | Dropdown | Optional taxonomy selection | Adds geographic context | Filters, analytics, reporting |
| Program Type | No | Dropdown | Optional taxonomy selection | Adds program categorization | Filters, analytics, reporting |
| Verified | Later step | Boolean | Defaults to false; changed during review | Distinguishes reviewed evidence from raw intake | Verification queue, analytics, reporting confidence |
| Verification Note | Later step | Long text | Optional during verification | Explains review decisions or caveats | Verification workflow, auditability |
| Report Section Mapping | Later step | Multi-select | Assigned after capture as needed | Connects evidence to quarterly report sections | Report builder and evidence browsing |

## What Data Capture Should Do

| Requirement | Expected Behavior |
| --- | --- |
| Support two evidence modes | Allow either file-backed evidence or note-only evidence |
| Enforce minimum completeness | Prevent save unless required metadata is present |
| Derive reporting period | Automatically calculate quarter and year from event date |
| Validate file behavior | Require a file for file evidence and no file for note evidence |
| Save to the right place | Store file in Supabase Storage and metadata in Supabase SQL |
| Preserve searchability | Save title, keywords, and notes so evidence can be found later |
| Prepare downstream workflows | Make saved evidence usable by library, verification, report builder, and analytics |

## What Analysis Should Do

| Analysis Need | Source | Analysis Should Do | Analysis Should Not Do |
| --- | --- | --- | --- |
| Detailed evidence review | `vw_evidence_flat` | Show one row per evidence item with taxonomy labels and reporting context | Rebuild many-table joins manually in the dashboard |
| Verification tracking | `vw_verification_summary` | Show totals, verified/unverified counts, and verification rate by quarter, partner, and theme | Create a separate verification logic outside the database views |
| Quarter/category breakdowns | `vw_quarter_summary` | Show evidence counts by quarter, type, partner, theme, location, and program type | Duplicate the same aggregation logic inside the Next.js app |
| Dashboard delivery | Supabase views | Display an in-app analytics dashboard in `/app/analytics` using `vw_evidence_flat`, `vw_verification_summary`, and `vw_quarter_summary` | Duplicate conflicting reporting logic outside the curated SQL views |
| Reporting support | Curated SQL views | Help users identify patterns, gaps, and reporting-ready evidence | Replace human narrative writing or evidence verification |

## Non-Goals

| Area | Explicit Non-Goal |
| --- | --- |
| Auth model | No multi-user role system in MVP |
| Analytics | No external BI dependency required for dashboards |
| Integrations | No external syncs such as Google Drive, SharePoint, Kobo, email, or Telegram in the MVP scope |
| AI | No AI-generated reporting workflow in the approved MVP |
