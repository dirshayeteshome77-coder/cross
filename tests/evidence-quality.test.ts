import assert from "node:assert/strict";
import test from "node:test";
import {
  annotateEvidenceLibraryRows,
  filterEvidenceLibraryRowsByQuality,
  hasEvidenceKeywords,
  summarizeEvidenceLibraryRows,
} from "@/lib/evidence-quality";
import type { EvidenceLibraryRow } from "@/lib/supabase/types";

function createRow(
  overrides: Partial<EvidenceLibraryRow> & Pick<EvidenceLibraryRow, "id" | "title">,
): Omit<EvidenceLibraryRow, "has_report_mapping" | "needs_keywords"> {
  return {
    id: overrides.id,
    title: overrides.title,
    keywords: overrides.keywords ?? null,
    notes: overrides.notes ?? null,
    evidence_type: overrides.evidence_type ?? "note",
    event_date: overrides.event_date ?? "2026-03-01",
    quarter: overrides.quarter ?? "Q4",
    year: overrides.year ?? 2025,
    verified: overrides.verified ?? false,
    created_at: overrides.created_at ?? "2026-03-02T00:00:00.000Z",
    partner_id: overrides.partner_id ?? "partner-1",
    theme_id: overrides.theme_id ?? "theme-1",
    location_id: overrides.location_id ?? null,
    program_type_id: overrides.program_type_id ?? null,
    partner_name: overrides.partner_name,
    theme_name: overrides.theme_name,
    location_name: overrides.location_name ?? null,
    program_type_name: overrides.program_type_name ?? null,
  };
}

test("hasEvidenceKeywords returns false for blank keywords", () => {
  assert.equal(hasEvidenceKeywords(null), false);
  assert.equal(hasEvidenceKeywords("   "), false);
  assert.equal(hasEvidenceKeywords("budget"), true);
});

test("annotateEvidenceLibraryRows marks keyword and mapping quality flags", () => {
  const rows = annotateEvidenceLibraryRows(
    [
      createRow({ id: "e-1", title: "Mapped row", keywords: "budget" }),
      createRow({ id: "e-2", title: "Needs metadata", keywords: null }),
    ],
    new Set(["e-1"]),
  );

  assert.deepEqual(
    rows.map((row) => ({
      id: row.id,
      has_report_mapping: row.has_report_mapping,
      needs_keywords: row.needs_keywords,
    })),
    [
      { id: "e-1", has_report_mapping: true, needs_keywords: false },
      { id: "e-2", has_report_mapping: false, needs_keywords: true },
    ],
  );
});

test("filterEvidenceLibraryRowsByQuality narrows rows by selected gap", () => {
  const rows = annotateEvidenceLibraryRows(
    [
      createRow({ id: "e-1", title: "Mapped row", keywords: "budget" }),
      createRow({ id: "e-2", title: "Needs keywords", keywords: null }),
      createRow({ id: "e-3", title: "Needs mapping", keywords: "review" }),
    ],
    new Set(["e-1", "e-2"]),
  );

  assert.deepEqual(
    filterEvidenceLibraryRowsByQuality(rows, "missingKeywords").map(
      (row) => row.id,
    ),
    ["e-2"],
  );
  assert.deepEqual(
    filterEvidenceLibraryRowsByQuality(rows, "missingReportMapping").map(
      (row) => row.id,
    ),
    ["e-3"],
  );
});

test("summarizeEvidenceLibraryRows reports verified and metadata-gap counts", () => {
  const rows = annotateEvidenceLibraryRows(
    [
      createRow({
        id: "e-1",
        title: "Verified mapped",
        verified: true,
        keywords: "budget",
      }),
      createRow({
        id: "e-2",
        title: "Unverified missing metadata",
        verified: false,
        keywords: null,
      }),
    ],
    new Set(["e-1"]),
  );

  assert.deepEqual(summarizeEvidenceLibraryRows(rows), {
    total: 2,
    verified: 1,
    unverified: 1,
    missingKeywords: 1,
    missingReportMapping: 1,
  });
});
