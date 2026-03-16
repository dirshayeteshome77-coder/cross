import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultReportFilters,
  getCurrentReportingQuarterAndYear,
  getNextReportingQuarterAndYear,
  getQuarterDateRange,
  getUpcomingReportingQuarterAndYear,
  parseReportContentJson,
  parseReportEditorContentJson,
  parseReportFiltersJson,
} from "../lib/reports";

test("getQuarterDateRange maps Q4 to Jan-Mar of next calendar year", () => {
  const range = getQuarterDateRange("Q4", 2025);

  assert.deepEqual(range, {
    startDate: "2026-01-01",
    endDate: "2026-03-31",
  });
});

test("createDefaultReportFilters uses quarter-derived date range", () => {
  const filters = createDefaultReportFilters("Q2", 2026);

  assert.deepEqual(filters, {
    startDate: "2026-07-01",
    endDate: "2026-09-30",
    partnerIds: [],
    themeIds: [],
  });
});

test("getCurrentReportingQuarterAndYear maps March dates to prior reporting year Q4", () => {
  const cycle = getCurrentReportingQuarterAndYear(new Date("2026-03-15T12:00:00Z"));

  assert.deepEqual(cycle, {
    quarter: "Q4",
    year: 2025,
  });
});

test("getNextReportingQuarterAndYear advances Q4 into the next reporting year", () => {
  const cycle = getNextReportingQuarterAndYear({
    quarter: "Q4",
    year: 2025,
  });

  assert.deepEqual(cycle, {
    quarter: "Q1",
    year: 2026,
  });
});

test("getUpcomingReportingQuarterAndYear targets the next reporting cycle", () => {
  const cycle = getUpcomingReportingQuarterAndYear(new Date("2026-03-15T12:00:00Z"));

  assert.deepEqual(cycle, {
    quarter: "Q1",
    year: 2026,
  });
});

test("parseReportFiltersJson falls back for invalid payload", () => {
  const parsed = parseReportFiltersJson(null, "Q3", 2026);

  assert.deepEqual(parsed, {
    startDate: "2026-10-01",
    endDate: "2026-12-31",
    partnerIds: [],
    themeIds: [],
  });
});

test("parseReportContentJson falls back to empty structure", () => {
  const parsed = parseReportContentJson(null);

  assert.equal(parsed.country, "Ethiopia");
  assert.equal(parsed.section1.externalContext, "");
  assert.equal(parsed.section6.secondStoryEnabled, false);
  assert.deepEqual(parsed.section5.cards.map((card) => card.title), [
    "Gender Equality",
    "Advocacy",
    "Human Rights",
    "Environment",
    "Innovation",
  ]);
  assert.deepEqual(parsed.section9.lastQuarterUpdates, []);
});

test("parseReportContentJson converts legacy flat content into structured rows", () => {
  const parsed = parseReportContentJson({
    section2TrackingIndicators: "Indicator A | 14 | Strong progress",
    section3SpecialProjects:
      "Project X | finished | https://example.org/report | Closed successfully",
    section4MandatesTable: "Volunteer A | Q2 2026 | Y | https://example.org/final",
    section4VolunteerNarrative: "Volunteer A | Led local training rollout",
    section8ChallengesMitigations: "Challenge A | Mitigation A",
    section8RecommendationsLessons: "Lesson 1\nLesson 2",
    section9LastQuarterUpdates: "Update 1\nUpdate 2",
  });

  assert.equal(parsed.section2.rows[0]?.activityIndicatorLabel, "Indicator A");
  assert.equal(parsed.section2.rows[0]?.result, "14");
  assert.equal(parsed.section3.rows[0]?.status, "finished");
  assert.equal(parsed.section4.completedMandates[0]?.finalReportSubmitted, true);
  assert.equal(
    parsed.section4.volunteerNarratives[0]?.keyAchievements,
    "Led local training rollout",
  );
  assert.equal(parsed.section8.pairs[0]?.mitigation, "Mitigation A");
  assert.deepEqual(parsed.section8.recommendations, ["Lesson 1", "Lesson 2"]);
  assert.deepEqual(parsed.section9.lastQuarterUpdates, ["Update 1", "Update 2"]);
});

test("parseReportContentJson preserves structured volunteer narrative evidence ids", () => {
  const parsed = parseReportContentJson({
    country: "Kenya",
    section4: {
      completedMandates: [],
      volunteerNarratives: [
        {
          id: "volunteer-1",
          volunteerName: "Volunteer A",
          keyAchievements: "Led local training rollout",
          evidenceIds: ["e-vol-1"],
        },
      ],
      evidenceIds: ["e-legacy-4"],
    },
  });

  assert.equal(parsed.country, "Kenya");
  assert.deepEqual(parsed.section4.volunteerNarratives[0]?.evidenceIds, ["e-vol-1"]);
  assert.deepEqual(parsed.section4.evidenceIds, ["e-legacy-4"]);
});

test("parseReportEditorContentJson flattens structured content for the current editor", () => {
  const parsed = parseReportEditorContentJson({
    section2: {
      rows: [
        {
          id: "tracking-indicator-1",
          activityIndicatorLabel: "Indicator A",
          result: "14",
          notes: "Strong progress",
          evidenceIds: ["e-row-1"],
        },
      ],
      evidenceIds: ["e-1"],
    },
    section5: {
      cards: [
        {
          themeKey: "genderEquality",
          title: "Gender Equality",
          narrative: "Gender work summary",
          evidenceIds: ["e-theme-1"],
        },
      ],
      evidenceIds: ["e-2"],
    },
    section8: {
      pairs: [
        {
          id: "challenge-1",
          challenge: "Challenge A",
          mitigation: "Mitigation A",
        },
      ],
      recommendations: ["Lesson 1", "Lesson 2"],
      evidenceIds: ["e-3"],
    },
  });

  assert.equal(
    parsed.section2TrackingIndicators,
    "Indicator A | 14 | Strong progress",
  );
  assert.deepEqual(parsed.section2EvidenceIds, ["e-1"]);
  assert.equal(parsed.section5GenderNarrative, "Gender work summary");
  assert.equal(
    parsed.section8ChallengesMitigations,
    "Challenge A | Mitigation A",
  );
  assert.equal(parsed.section8RecommendationsLessons, "Lesson 1\nLesson 2");
});
