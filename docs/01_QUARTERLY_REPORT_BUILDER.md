# 01 — QUARTERLY REPORT BUILDER (WEB STRUCTURE)
This document defines the canonical web form structure for the Quarterly Narrative Report Builder in CROSS, derived from the provided quarterly reporting template.

This file is the source of truth for:
- the report-builder UI structure
- the shape persisted into `report_drafts.content_json`
- the Slice 5 acceptance criteria in `docs/04_QA_ACCEPTANCE.md`

MVP note:
- "Rich text" in this document means multiline narrative input with preserved line breaks.
- CROSS does not require an external WYSIWYG editor for MVP.

## Page Header
- Report Title: Quarterly Country Report
- Country: Ethiopia (editable later)
- Quarter selector: Q1/Q2/Q3/Q4
- Date range: auto-fill per quarter (editable)
- Optional filters: Partner(s), Theme(s)
- Buttons: Save Draft, Export, View Evidence Used

## Section 1: Country Summary
- External Context (rich text)
- Internal Context (rich text)
- Evidence references (picker)

## Section 2: Tracking Indicators
Editable table rows with:
- Activity/Indicator label
- Result (#)
- Notes
- Evidence attachments (picker)

## Section 3: Special Projects
Repeatable rows:
- Project title
- Status (ongoing/finished)
- Report link (URL)
- Notes

## Section 4: Volunteers
A) Completed mandates table:
- Volunteer name
- Quarter completed
- Final report submitted (Y/N)
- Final report link

B) Volunteer narrative blocks:
- Volunteer name
- Key achievements this quarter (rich text)
- Evidence references (picker)

## Section 5: Actions linked to thematics
Accordion cards per theme:
- Gender Equality
- Advocacy
- Human Rights
- Environment
- Innovation

Each card:
- Narrative (rich text)
- Evidence references (picker)

## Section 6: Success Story (<=250 words)
- Story title
- Story narrative (word counter)
- Photo (select from evidence library) + caption
- Optional second story toggle

## Section 7: Outcome Based Schedule update
- Checkbox: OBS updated
- Optional link field

## Section 8: Challenges and mitigations
Structured builder:
- Challenge + mitigation pairs
- Recommendations/lessons learned bullets
- Evidence references optional

## Section 9: Updates and next steps
- Update on last quarter priorities (bullets)
- Next quarter priorities (bullets)
