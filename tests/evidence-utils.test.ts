import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEvidenceStoragePath,
  deriveQuarterAndYear,
  EVIDENCE_TYPE_OPTIONS,
} from "../lib/evidence";

test("deriveQuarterAndYear maps Apr-Jun to Q1 current year", () => {
  const result = deriveQuarterAndYear("2026-04-05");

  assert.deepEqual(result, { quarter: "Q1", year: 2026 });
});

test("deriveQuarterAndYear maps Jan-Mar to Q4 previous reporting year", () => {
  const result = deriveQuarterAndYear("2026-02-14");

  assert.deepEqual(result, { quarter: "Q4", year: 2025 });
});

test("buildEvidenceStoragePath uses expected hierarchy and sanitization", () => {
  const path = buildEvidenceStoragePath({
    evidenceId: "abc-123",
    year: 2026,
    quarter: "Q2",
    partnerName: "Partner Name / East",
    fileName: "My Report 2026?.pdf",
  });

  assert.equal(
    path,
    "evidence/2026/Q2/partner-name-east/abc-123/My-Report-2026-.pdf",
  );
});

test("EVIDENCE_TYPE_OPTIONS stays aligned to the fixed MVP evidence types", () => {
  assert.deepEqual(
    EVIDENCE_TYPE_OPTIONS.map((option) => option.value),
    ["photo", "pdf", "docx", "xlsx", "note"],
  );

  const noteOption = EVIDENCE_TYPE_OPTIONS.find((option) => option.value === "note");
  assert.equal(noteOption?.requiresFile, false);

  const fileOptions = EVIDENCE_TYPE_OPTIONS.filter(
    (option) => option.value !== "note",
  );
  assert.equal(fileOptions.every((option) => option.requiresFile), true);
});
