import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
  filterReportEvidenceBrowserOptions,
  paginateReportEvidenceBrowserOptions,
} from "@/lib/report-evidence-browser";

const evidenceRows = [
  {
    id: "e-1",
    title: "Partner story photo",
    evidence_type: "photo" as const,
    event_date: "2026-06-20",
    verified: true,
    partner_name: "Partner A",
    theme_name: "Theme A",
  },
  {
    id: "e-2",
    title: "Partner story note",
    evidence_type: "note" as const,
    event_date: "2026-06-21",
    verified: false,
    partner_name: "Partner A",
    theme_name: "Theme B",
  },
  {
    id: "e-3",
    title: "Theme spotlight",
    evidence_type: "pdf" as const,
    event_date: "2026-06-18",
    verified: true,
    partner_name: "Partner B",
    theme_name: "Theme B",
  },
];

test("filterReportEvidenceBrowserOptions prefers verified rows by default", () => {
  const result = filterReportEvidenceBrowserOptions(
    evidenceRows,
    DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
  );

  assert.deepEqual(
    result.map((row) => row.id),
    ["e-1", "e-3"],
  );
});

test("filterReportEvidenceBrowserOptions can include unverified rows when requested", () => {
  const result = filterReportEvidenceBrowserOptions(evidenceRows, {
    ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
    verified: "all",
  });

  assert.deepEqual(
    result.map((row) => row.id),
    ["e-1", "e-3", "e-2"],
  );
});

test("filterReportEvidenceBrowserOptions matches title, partner, theme, and id", () => {
  assert.deepEqual(
    filterReportEvidenceBrowserOptions(evidenceRows, {
      ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
      verified: "all",
      search: "partner b",
    }).map((row) => row.id),
    ["e-3"],
  );

  assert.deepEqual(
    filterReportEvidenceBrowserOptions(evidenceRows, {
      ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
      verified: "all",
      search: "e-2",
    }).map((row) => row.id),
    ["e-2"],
  );
});

test("paginateReportEvidenceBrowserOptions returns the requested page window", () => {
  const result = paginateReportEvidenceBrowserOptions(evidenceRows, {
    ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
    verified: "all",
    pageSize: 2,
    page: 2,
  });

  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 2);
  assert.deepEqual(
    result.rows.map((row) => row.id),
    ["e-3"],
  );
});
