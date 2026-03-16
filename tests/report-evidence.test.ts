import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSelectedEvidenceIdsBySection,
  buildSectionScopedEvidenceOptions,
  collectSelectedEvidenceIds,
  collectUsedEvidenceIdsFromReportContent,
} from "@/lib/report-evidence";

const reportSections = [
  {
    id: "rs-1",
    name: "Country Summary",
    active: true,
    sort_order: 1,
    created_at: "2026-03-08T00:00:00.000Z",
  },
  {
    id: "rs-4",
    name: "Volunteers",
    active: true,
    sort_order: 4,
    created_at: "2026-03-08T00:00:00.000Z",
  },
  {
    id: "rs-6",
    name: "Success Story",
    active: true,
    sort_order: 6,
    created_at: "2026-03-08T00:00:00.000Z",
  },
] as const;

const evidenceOptions = [
  { id: "e-1", evidence_type: "note" as const },
  { id: "e-2", evidence_type: "photo" as const },
  { id: "e-3", evidence_type: "pdf" as const },
];

test("buildSelectedEvidenceIdsBySection maps structured report content to section keys", () => {
  const result = buildSelectedEvidenceIdsBySection({
    country: "Ethiopia",
    section1: { externalContext: "", internalContext: "", evidenceIds: ["e-1"] },
    section2: {
      rows: [
        {
          id: "tracking-1",
          activityIndicatorLabel: "Indicator A",
          result: "8",
          notes: "",
          evidenceIds: ["e-row-1"],
        },
      ],
      evidenceIds: ["e-2"],
    },
    section3: { rows: [], evidenceIds: [] },
    section4: {
      completedMandates: [],
      volunteerNarratives: [
        {
          id: "volunteer-1",
          volunteerName: "Volunteer A",
          keyAchievements: "Led training rollout",
          evidenceIds: ["e-vol-1"],
        },
      ],
      evidenceIds: ["e-3"],
    },
    section5: {
      cards: [
        {
          themeKey: "genderEquality",
          title: "Gender Equality",
          narrative: "",
          evidenceIds: ["e-4"],
        },
      ],
      evidenceIds: [],
    },
    section6: {
      primaryStory: {
        title: "",
        narrative: "",
        photoEvidenceId: "e-photo",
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
    section7: { obsUpdated: false, obsLink: "" },
    section8: { pairs: [], recommendations: [], evidenceIds: ["e-8"] },
    section9: { lastQuarterUpdates: [], nextQuarterPriorities: [], evidenceIds: [] },
  });

  assert.deepEqual(result, {
    section1EvidenceIds: ["e-1"],
    section2EvidenceIds: ["e-2"],
    "section2RowEvidenceIds:tracking-1": ["e-row-1"],
    section3EvidenceIds: [],
    "section4NarrativeEvidenceIds:volunteer-1": ["e-vol-1"],
    section4EvidenceIds: ["e-3"],
    section5GenderEqualityEvidenceIds: ["e-4"],
    section5AdvocacyEvidenceIds: [],
    section5HumanRightsEvidenceIds: [],
    section5EnvironmentEvidenceIds: [],
    section5InnovationEvidenceIds: [],
    section5EvidenceIds: [],
    section6StoryPhotoEvidenceId: ["e-photo"],
    section6SecondStoryPhotoEvidenceId: [],
    section8EvidenceIds: ["e-8"],
    section9EvidenceIds: [],
  });
});

test("buildSectionScopedEvidenceOptions narrows to mapped evidence when section mappings exist", () => {
  const result = buildSectionScopedEvidenceOptions({
    evidenceOptions,
    reportSections: [...reportSections],
    mappings: [
      {
        evidence_item_id: "e-1",
        report_section_id: "rs-1",
      },
    ],
    selectedIdsByKey: {
      section1EvidenceIds: [],
      section2EvidenceIds: [],
      section3EvidenceIds: [],
      section4EvidenceIds: [],
      section5GenderEqualityEvidenceIds: [],
      section5AdvocacyEvidenceIds: [],
      section5HumanRightsEvidenceIds: [],
      section5EnvironmentEvidenceIds: [],
      section5InnovationEvidenceIds: [],
      section5EvidenceIds: [],
      section6StoryPhotoEvidenceId: [],
      section6SecondStoryPhotoEvidenceId: [],
      section8EvidenceIds: [],
      section9EvidenceIds: [],
    },
  });

  assert.deepEqual(
    result.section1EvidenceIds.map((row) => row.id),
    ["e-1"],
  );
});

test("buildSectionScopedEvidenceOptions scopes volunteer narrative evidence to section 4 mappings", () => {
  const result = buildSectionScopedEvidenceOptions({
    evidenceOptions,
    reportSections: [...reportSections],
    mappings: [
      {
        evidence_item_id: "e-3",
        report_section_id: "rs-4",
      },
    ],
    selectedIdsByKey: {
      section1EvidenceIds: [],
      section2EvidenceIds: [],
      section3EvidenceIds: [],
      "section4NarrativeEvidenceIds:volunteer-1": [],
      section4EvidenceIds: [],
      section5GenderEqualityEvidenceIds: [],
      section5AdvocacyEvidenceIds: [],
      section5HumanRightsEvidenceIds: [],
      section5EnvironmentEvidenceIds: [],
      section5InnovationEvidenceIds: [],
      section5EvidenceIds: [],
      section6StoryPhotoEvidenceId: [],
      section6SecondStoryPhotoEvidenceId: [],
      section8EvidenceIds: [],
      section9EvidenceIds: [],
    },
  });

  assert.deepEqual(
    result["section4NarrativeEvidenceIds:volunteer-1"].map((row) => row.id),
    ["e-3"],
  );
});

test("buildSectionScopedEvidenceOptions falls back to broad scope when no mappings exist for a section", () => {
  const result = buildSectionScopedEvidenceOptions({
    evidenceOptions,
    reportSections: [...reportSections],
    mappings: [],
    selectedIdsByKey: {
      section1EvidenceIds: [],
      section2EvidenceIds: [],
      section3EvidenceIds: [],
      section4EvidenceIds: [],
      section5GenderEqualityEvidenceIds: [],
      section5AdvocacyEvidenceIds: [],
      section5HumanRightsEvidenceIds: [],
      section5EnvironmentEvidenceIds: [],
      section5InnovationEvidenceIds: [],
      section5EvidenceIds: [],
      section6StoryPhotoEvidenceId: [],
      section6SecondStoryPhotoEvidenceId: [],
      section8EvidenceIds: [],
      section9EvidenceIds: [],
    },
  });

  assert.deepEqual(
    result.section1EvidenceIds.map((row) => row.id),
    ["e-1", "e-2", "e-3"],
  );
});

test("buildSectionScopedEvidenceOptions preserves selected evidence and keeps success story photo options photo-only", () => {
  const result = buildSectionScopedEvidenceOptions({
    evidenceOptions,
    reportSections: [...reportSections],
    mappings: [
      {
        evidence_item_id: "e-3",
        report_section_id: "rs-6",
      },
    ],
    selectedIdsByKey: {
      section1EvidenceIds: [],
      section2EvidenceIds: [],
      section3EvidenceIds: [],
      section4EvidenceIds: [],
      section5GenderEqualityEvidenceIds: [],
      section5AdvocacyEvidenceIds: [],
      section5HumanRightsEvidenceIds: [],
      section5EnvironmentEvidenceIds: [],
      section5InnovationEvidenceIds: [],
      section5EvidenceIds: [],
      section6StoryPhotoEvidenceId: ["e-2"],
      section6SecondStoryPhotoEvidenceId: [],
      section8EvidenceIds: [],
      section9EvidenceIds: [],
    },
  });

  assert.deepEqual(
    result.section6StoryPhotoEvidenceId.map((row) => row.id),
    ["e-2"],
  );
});

test("collectSelectedEvidenceIds returns unique ids in section order", () => {
  const result = collectSelectedEvidenceIds({
    section1EvidenceIds: ["e-1", "e-2"],
    section2EvidenceIds: ["e-2", "e-3"],
    "section2RowEvidenceIds:tracking-1": ["e-row-1"],
    section3EvidenceIds: [],
    "section4NarrativeEvidenceIds:volunteer-1": ["e-vol-1"],
    section4EvidenceIds: ["e-4"],
    section5GenderEqualityEvidenceIds: ["e-5"],
    section5AdvocacyEvidenceIds: [],
    section5HumanRightsEvidenceIds: [],
    section5EnvironmentEvidenceIds: [],
    section5InnovationEvidenceIds: [],
    section5EvidenceIds: [],
    section6StoryPhotoEvidenceId: ["e-6"],
    section6SecondStoryPhotoEvidenceId: ["e-7"],
    section8EvidenceIds: [],
    section9EvidenceIds: ["e-1", "e-5"],
  });

  assert.deepEqual(result, [
    "e-1",
    "e-2",
    "e-3",
    "e-row-1",
    "e-vol-1",
    "e-4",
    "e-5",
    "e-6",
    "e-7",
  ]);
});

test("collectUsedEvidenceIdsFromReportContent returns unique ids in section order", () => {
  const result = collectUsedEvidenceIdsFromReportContent({
    country: "Ethiopia",
    section1: { externalContext: "", internalContext: "", evidenceIds: ["e-1"] },
    section2: {
      rows: [
        {
          id: "tracking-1",
          activityIndicatorLabel: "",
          result: "",
          notes: "",
          evidenceIds: ["e-row-1"],
        },
      ],
      evidenceIds: ["e-2", "e-3"],
    },
    section3: { rows: [], evidenceIds: ["e-3"] },
    section4: {
      completedMandates: [],
      volunteerNarratives: [
        {
          id: "volunteer-1",
          volunteerName: "Volunteer A",
          keyAchievements: "Led training rollout",
          evidenceIds: ["e-vol-1"],
        },
      ],
      evidenceIds: [],
    },
    section5: {
      cards: [
        {
          themeKey: "genderEquality",
          title: "Gender Equality",
          narrative: "",
          evidenceIds: ["e-4"],
        },
      ],
      evidenceIds: [],
    },
    section6: {
      primaryStory: {
        title: "",
        narrative: "",
        photoEvidenceId: "e-photo",
        photoCaption: "",
      },
      secondStoryEnabled: true,
      secondStory: {
        title: "",
        narrative: "",
        photoEvidenceId: "e-photo-2",
        photoCaption: "",
      },
    },
    section7: { obsUpdated: false, obsLink: "" },
    section8: { pairs: [], recommendations: [], evidenceIds: ["e-8"] },
    section9: { lastQuarterUpdates: [], nextQuarterPriorities: [], evidenceIds: ["e-1"] },
  });

  assert.deepEqual(result, [
    "e-1",
    "e-2",
    "e-3",
    "e-row-1",
    "e-vol-1",
    "e-4",
    "e-photo",
    "e-photo-2",
    "e-8",
  ]);
});
