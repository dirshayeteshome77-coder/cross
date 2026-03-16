import assert from "node:assert/strict";
import test from "node:test";
import {
  parseReportDraftWriteBody,
  validateReportDraftWriteBody,
} from "@/lib/report-draft-write";

test("parseReportDraftWriteBody parses valid payload", () => {
  const parsed = parseReportDraftWriteBody({
    quarter: "Q2",
    year: 2026,
    filtersJson: {
      partnerIds: ["partner-1"],
    },
    contentJson: {
      section1: {
        externalContext: "Some narrative",
      },
    },
  });

  assert.ok(parsed);
  assert.equal(parsed.quarter, "Q2");
  assert.equal(parsed.year, 2026);
});

test("parseReportDraftWriteBody rejects invalid quarter", () => {
  const parsed = parseReportDraftWriteBody({
    quarter: "Q9",
    year: 2026,
    filtersJson: {},
    contentJson: {},
  });

  assert.equal(parsed, null);
});

test("parseReportDraftWriteBody rejects non-integer year", () => {
  const parsed = parseReportDraftWriteBody({
    quarter: "Q1",
    year: 2026.5,
    filtersJson: {},
    contentJson: {},
  });

  assert.equal(parsed, null);
});

test("parseReportDraftWriteBody falls back missing JSON fields to normalized defaults", () => {
  const parsed = parseReportDraftWriteBody({
    quarter: "Q4",
    year: 2025,
  });

  assert.ok(parsed);
  assert.deepEqual(parsed.filtersJson, {
    startDate: "2026-01-01",
    endDate: "2026-03-31",
    partnerIds: [],
    themeIds: [],
  });
  assert.deepEqual(parsed.contentJson, {
    country: "Ethiopia",
    section1: {
      externalContext: "",
      internalContext: "",
      evidenceIds: [],
    },
    section2: {
      rows: [],
      evidenceIds: [],
    },
    section3: {
      rows: [],
      evidenceIds: [],
    },
    section4: {
      completedMandates: [],
      volunteerNarratives: [],
      evidenceIds: [],
    },
    section5: {
      cards: [
        {
          themeKey: "genderEquality",
          title: "Gender Equality",
          narrative: "",
          evidenceIds: [],
        },
        {
          themeKey: "advocacy",
          title: "Advocacy",
          narrative: "",
          evidenceIds: [],
        },
        {
          themeKey: "humanRights",
          title: "Human Rights",
          narrative: "",
          evidenceIds: [],
        },
        {
          themeKey: "environment",
          title: "Environment",
          narrative: "",
          evidenceIds: [],
        },
        {
          themeKey: "innovation",
          title: "Innovation",
          narrative: "",
          evidenceIds: [],
        },
      ],
      evidenceIds: [],
    },
    section6: {
      primaryStory: {
        title: "",
        narrative: "",
        photoEvidenceId: "",
        photoCaption: "",
      },
      secondStoryEnabled: false,
      secondStory: {
        title: "",
        narrative: "",
        photoEvidenceId: "",
        photoCaption: "",
      },
    },
    section7: {
      obsUpdated: false,
      obsLink: "",
    },
    section8: {
      pairs: [],
      recommendations: [],
      evidenceIds: [],
    },
    section9: {
      lastQuarterUpdates: [],
      nextQuarterPriorities: [],
      evidenceIds: [],
    },
  });
});

test("validateReportDraftWriteBody rejects inverted report date range", () => {
  const validation = validateReportDraftWriteBody({
    quarter: "Q2",
    year: 2026,
    filtersJson: {
      startDate: "2026-09-30",
      endDate: "2026-07-01",
    },
    contentJson: {},
  });

  assert.deepEqual(validation, {
    error: "Report start date must be on or before the end date.",
  });
});

test("validateReportDraftWriteBody rejects success stories longer than 250 words", () => {
  const validation = validateReportDraftWriteBody({
    quarter: "Q2",
    year: 2026,
    filtersJson: {},
    contentJson: {
      section6: {
        primaryStory: {
          title: "Long story",
          narrative: new Array(252).fill("word").join(" "),
          photoEvidenceId: "",
          photoCaption: "",
        },
      },
    },
  });

  assert.deepEqual(validation, {
    error: "Success Story must be 250 words or fewer.",
  });
});
