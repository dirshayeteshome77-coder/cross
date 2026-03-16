import assert from "node:assert/strict";
import test from "node:test";
import { parseEvidenceDetailUpdateBody } from "@/lib/evidence-detail-write";

test("parseEvidenceDetailUpdateBody parses valid payload and trims fields", () => {
  const parsed = parseEvidenceDetailUpdateBody({
    title: "  Evidence Title  ",
    keywords: "  alpha, beta  ",
    notes: "  Note body  ",
    partnerId: " partner-1 ",
    themeId: " theme-1 ",
    locationId: " location-1 ",
    programTypeId: " program-1 ",
    eventDate: " 2026-07-09 ",
    quarter: "Q2",
    year: 2026,
    verified: true,
    verificationNote: "  checked ",
    reportSectionIds: [" section-1 ", "", "section-2", 3],
    existingVerifiedAt: " 2026-07-10T00:00:00.000Z ",
  });

  assert.ok(parsed);
  assert.equal(parsed.title, "Evidence Title");
  assert.equal(parsed.keywords, "alpha, beta");
  assert.equal(parsed.partnerId, "partner-1");
  assert.equal(parsed.themeId, "theme-1");
  assert.equal(parsed.eventDate, "2026-07-09");
  assert.deepEqual(parsed.reportSectionIds, ["section-1", "section-2"]);
  assert.equal(parsed.verificationNote, "checked");
});

test("parseEvidenceDetailUpdateBody rejects empty required strings", () => {
  const parsed = parseEvidenceDetailUpdateBody({
    title: "   ",
    partnerId: "partner-1",
    themeId: "theme-1",
    eventDate: "2026-07-09",
    quarter: "Q2",
    year: 2026,
    verified: false,
    reportSectionIds: [],
  });

  assert.equal(parsed, null);
});

test("parseEvidenceDetailUpdateBody rejects invalid quarter", () => {
  const parsed = parseEvidenceDetailUpdateBody({
    title: "Evidence",
    partnerId: "partner-1",
    themeId: "theme-1",
    eventDate: "2026-07-09",
    quarter: "Q9",
    year: 2026,
    verified: false,
    reportSectionIds: [],
  });

  assert.equal(parsed, null);
});

test("parseEvidenceDetailUpdateBody rejects non-array report sections", () => {
  const parsed = parseEvidenceDetailUpdateBody({
    title: "Evidence",
    partnerId: "partner-1",
    themeId: "theme-1",
    eventDate: "2026-07-09",
    quarter: "Q2",
    year: 2026,
    verified: false,
    reportSectionIds: "section-1",
  });

  assert.equal(parsed, null);
});
