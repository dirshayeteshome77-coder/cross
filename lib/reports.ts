import { deriveQuarterAndYear } from "@/lib/evidence";
import type { Json, QuarterLabel } from "@/lib/supabase/types";

export type ReportBuilderFilters = {
  startDate: string;
  endDate: string;
  partnerIds: string[];
  themeIds: string[];
};

export type ReportTrackingIndicatorRow = {
  id: string;
  activityIndicatorLabel: string;
  result: string;
  notes: string;
  evidenceIds: string[];
};

export type ReportSpecialProjectStatus = "ongoing" | "finished";

export type ReportSpecialProjectRow = {
  id: string;
  projectTitle: string;
  status: ReportSpecialProjectStatus;
  reportLink: string;
  notes: string;
};

export type ReportVolunteerMandateRow = {
  id: string;
  volunteerName: string;
  quarterCompleted: string;
  finalReportSubmitted: boolean;
  finalReportLink: string;
};

export type ReportVolunteerNarrativeBlock = {
  id: string;
  volunteerName: string;
  keyAchievements: string;
  evidenceIds: string[];
};

export type ReportThematicCardKey =
  | "genderEquality"
  | "advocacy"
  | "humanRights"
  | "environment"
  | "innovation";

export type ReportThematicActionCard = {
  themeKey: ReportThematicCardKey;
  title: string;
  narrative: string;
  evidenceIds: string[];
};

export type ReportSuccessStory = {
  title: string;
  narrative: string;
  photoEvidenceId: string;
  photoCaption: string;
};

export type ReportChallengeMitigationPair = {
  id: string;
  challenge: string;
  mitigation: string;
};

export type ReportBuilderContent = {
  country: string;
  section1: {
    externalContext: string;
    internalContext: string;
    evidenceIds: string[];
  };
  section2: {
    rows: ReportTrackingIndicatorRow[];
    evidenceIds: string[];
  };
  section3: {
    rows: ReportSpecialProjectRow[];
    evidenceIds: string[];
  };
  section4: {
    completedMandates: ReportVolunteerMandateRow[];
    volunteerNarratives: ReportVolunteerNarrativeBlock[];
    evidenceIds: string[];
  };
  section5: {
    cards: ReportThematicActionCard[];
    evidenceIds: string[];
  };
  section6: {
    primaryStory: ReportSuccessStory;
    secondStoryEnabled: boolean;
    secondStory: ReportSuccessStory;
  };
  section7: {
    obsUpdated: boolean;
    obsLink: string;
  };
  section8: {
    pairs: ReportChallengeMitigationPair[];
    recommendations: string[];
    evidenceIds: string[];
  };
  section9: {
    lastQuarterUpdates: string[];
    nextQuarterPriorities: string[];
    evidenceIds: string[];
  };
};

export type ReportBuilderEditorContent = {
  section1ExternalContext: string;
  section1InternalContext: string;
  section1EvidenceIds: string[];
  section2TrackingIndicators: string;
  section2EvidenceIds: string[];
  section3SpecialProjects: string;
  section3EvidenceIds: string[];
  section4MandatesTable: string;
  section4VolunteerNarrative: string;
  section4EvidenceIds: string[];
  section5GenderNarrative: string;
  section5AdvocacyNarrative: string;
  section5HumanRightsNarrative: string;
  section5EnvironmentNarrative: string;
  section5InnovationNarrative: string;
  section5EvidenceIds: string[];
  section6StoryTitle: string;
  section6StoryNarrative: string;
  section6StoryPhotoEvidenceId: string;
  section6StoryPhotoCaption: string;
  section6SecondStoryEnabled: boolean;
  section6SecondStoryTitle: string;
  section6SecondStoryNarrative: string;
  section7ObsUpdated: boolean;
  section7ObsLink: string;
  section8ChallengesMitigations: string;
  section8RecommendationsLessons: string;
  section8EvidenceIds: string[];
  section9LastQuarterUpdates: string;
  section9NextQuarterPriorities: string;
  section9EvidenceIds: string[];
};

export type QuarterOption = {
  value: QuarterLabel;
  label: string;
};

export const REPORT_TITLE = "Quarterly Country Report";
export const REPORT_COUNTRY = "Ethiopia";
export const SUCCESS_STORY_WORD_LIMIT = 250;

export const QUARTER_OPTIONS: QuarterOption[] = [
  { value: "Q1", label: "Q1 (Apr-Jun)" },
  { value: "Q2", label: "Q2 (Jul-Sep)" },
  { value: "Q3", label: "Q3 (Oct-Dec)" },
  { value: "Q4", label: "Q4 (Jan-Mar, previous reporting year)" },
];

const THEMATIC_CARD_DEFINITIONS: Array<{
  key: ReportThematicCardKey;
  title: string;
}> = [
  { key: "genderEquality", title: "Gender Equality" },
  { key: "advocacy", title: "Advocacy" },
  { key: "humanRights", title: "Human Rights" },
  { key: "environment", title: "Environment" },
  { key: "innovation", title: "Innovation" },
];

export function getQuarterDateRange(quarter: QuarterLabel, year: number) {
  if (quarter === "Q1") {
    return { startDate: `${year}-04-01`, endDate: `${year}-06-30` };
  }

  if (quarter === "Q2") {
    return { startDate: `${year}-07-01`, endDate: `${year}-09-30` };
  }

  if (quarter === "Q3") {
    return { startDate: `${year}-10-01`, endDate: `${year}-12-31` };
  }

  return { startDate: `${year + 1}-01-01`, endDate: `${year + 1}-03-31` };
}

function formatDateAsIsoDate(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(value.getDate()).padStart(2, "0")}`;
}

export function getNextReportingQuarterAndYear(input: {
  quarter: QuarterLabel;
  year: number;
}) {
  if (input.quarter === "Q1") {
    return { quarter: "Q2" as const, year: input.year };
  }

  if (input.quarter === "Q2") {
    return { quarter: "Q3" as const, year: input.year };
  }

  if (input.quarter === "Q3") {
    return { quarter: "Q4" as const, year: input.year };
  }

  return { quarter: "Q1" as const, year: input.year + 1 };
}

export function getCurrentReportingQuarterAndYear(referenceDate: Date = new Date()) {
  const isoDate = formatDateAsIsoDate(referenceDate);

  return deriveQuarterAndYear(isoDate);
}

export function getUpcomingReportingQuarterAndYear(
  referenceDate: Date = new Date(),
) {
  return getNextReportingQuarterAndYear(
    getCurrentReportingQuarterAndYear(referenceDate),
  );
}

export function createDefaultReportFilters(
  quarter: QuarterLabel,
  year: number,
): ReportBuilderFilters {
  const range = getQuarterDateRange(quarter, year);

  return {
    startDate: range.startDate,
    endDate: range.endDate,
    partnerIds: [],
    themeIds: [],
  };
}

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function countWords(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return 0;
  }

  return trimmed.split(/\s+/).length;
}

export function validateReportFilters(filters: ReportBuilderFilters) {
  if (!isValidIsoDate(filters.startDate) || !isValidIsoDate(filters.endDate)) {
    return "Report date range must include a valid start and end date.";
  }

  if (filters.startDate > filters.endDate) {
    return "Report start date must be on or before the end date.";
  }

  return null;
}

export function validateReportContent(content: ReportBuilderContent) {
  if (
    countWords(content.section6.primaryStory.narrative) > SUCCESS_STORY_WORD_LIMIT
  ) {
    return `Success Story must be ${SUCCESS_STORY_WORD_LIMIT} words or fewer.`;
  }

  if (
    content.section6.secondStoryEnabled &&
    countWords(content.section6.secondStory.narrative) > SUCCESS_STORY_WORD_LIMIT
  ) {
    return `Second Success Story must be ${SUCCESS_STORY_WORD_LIMIT} words or fewer.`;
  }

  return null;
}

function createDefaultSuccessStory(): ReportSuccessStory {
  return {
    title: "",
    narrative: "",
    photoEvidenceId: "",
    photoCaption: "",
  };
}

function createDefaultThematicCards(): ReportThematicActionCard[] {
  return THEMATIC_CARD_DEFINITIONS.map((definition) => ({
    themeKey: definition.key,
    title: definition.title,
    narrative: "",
    evidenceIds: [],
  }));
}

export function createEmptyReportContent(): ReportBuilderContent {
  return {
    country: REPORT_COUNTRY,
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
      cards: createDefaultThematicCards(),
      evidenceIds: [],
    },
    section6: {
      primaryStory: createDefaultSuccessStory(),
      secondStoryEnabled: false,
      secondStory: createDefaultSuccessStory(),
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
  };
}

export function createEmptyReportEditorContent(): ReportBuilderEditorContent {
  return {
    section1ExternalContext: "",
    section1InternalContext: "",
    section1EvidenceIds: [],
    section2TrackingIndicators: "",
    section2EvidenceIds: [],
    section3SpecialProjects: "",
    section3EvidenceIds: [],
    section4MandatesTable: "",
    section4VolunteerNarrative: "",
    section4EvidenceIds: [],
    section5GenderNarrative: "",
    section5AdvocacyNarrative: "",
    section5HumanRightsNarrative: "",
    section5EnvironmentNarrative: "",
    section5InnovationNarrative: "",
    section5EvidenceIds: [],
    section6StoryTitle: "",
    section6StoryNarrative: "",
    section6StoryPhotoEvidenceId: "",
    section6StoryPhotoCaption: "",
    section6SecondStoryEnabled: false,
    section6SecondStoryTitle: "",
    section6SecondStoryNarrative: "",
    section7ObsUpdated: false,
    section7ObsLink: "",
    section8ChallengesMitigations: "",
    section8RecommendationsLessons: "",
    section8EvidenceIds: [],
    section9LastQuarterUpdates: "",
    section9NextQuarterPriorities: "",
    section9EvidenceIds: [],
  };
}

function isRecord(value: Json | null | undefined): value is Record<string, Json> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function readString(value: Json | undefined, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function readBoolean(value: Json | undefined, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function readStringArray(value: Json | undefined) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }

  return value.filter((entry): entry is string => typeof entry === "string");
}

function readRecordArray(value: Json | undefined) {
  if (!Array.isArray(value)) {
    return [] as Array<Record<string, Json>>;
  }

  return value.filter((entry): entry is Record<string, Json> => isRecord(entry));
}

function splitNonEmptyLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function splitPipeParts(line: string) {
  return line.split("|").map((part) => part.trim());
}

function formatPipeLine(values: string[]) {
  const normalized = [...values];

  while (
    normalized.length > 1 &&
    normalized[normalized.length - 1]?.trim().length === 0
  ) {
    normalized.pop();
  }

  return normalized.map((value) => value.trim()).join(" | ");
}

function parseSubmittedFlag(value: string) {
  const normalized = value.trim().toLowerCase();

  return (
    normalized === "y" ||
    normalized === "yes" ||
    normalized === "true" ||
    normalized === "1"
  );
}

function formatSubmittedFlag(value: boolean) {
  return value ? "Y" : "N";
}

function normalizeSpecialProjectStatus(value: string): ReportSpecialProjectStatus {
  return value.trim().toLowerCase() === "finished" ? "finished" : "ongoing";
}

function buildTrackingIndicatorRowsFromEditor(
  value: string,
): ReportTrackingIndicatorRow[] {
  return splitNonEmptyLines(value).map((line, index) => {
    const [label = "", result = "", ...notesParts] = splitPipeParts(line);

    return {
      id: `tracking-indicator-${index + 1}`,
      activityIndicatorLabel: label || line,
      result,
      notes: notesParts.join(" | "),
      evidenceIds: [],
    };
  });
}

function buildSpecialProjectRowsFromEditor(value: string): ReportSpecialProjectRow[] {
  return splitNonEmptyLines(value).map((line, index) => {
    const [projectTitle = "", status = "", reportLink = "", ...notesParts] =
      splitPipeParts(line);

    return {
      id: `special-project-${index + 1}`,
      projectTitle: projectTitle || line,
      status: normalizeSpecialProjectStatus(status),
      reportLink,
      notes: notesParts.join(" | "),
    };
  });
}

function buildVolunteerMandatesFromEditor(
  value: string,
): ReportVolunteerMandateRow[] {
  return splitNonEmptyLines(value).map((line, index) => {
    const [
      volunteerName = "",
      quarterCompleted = "",
      finalReportSubmitted = "",
      finalReportLink = "",
    ] = splitPipeParts(line);

    return {
      id: `volunteer-mandate-${index + 1}`,
      volunteerName: volunteerName || line,
      quarterCompleted,
      finalReportSubmitted: parseSubmittedFlag(finalReportSubmitted),
      finalReportLink,
    };
  });
}

function buildVolunteerNarrativesFromEditor(
  value: string,
): ReportVolunteerNarrativeBlock[] {
  return splitNonEmptyLines(value).map((line, index) => {
    const [volunteerName = "", ...achievementParts] = splitPipeParts(line);

    return {
      id: `volunteer-narrative-${index + 1}`,
      volunteerName: achievementParts.length > 0 ? volunteerName : "",
      keyAchievements:
        achievementParts.length > 0 ? achievementParts.join(" | ") : volunteerName,
      evidenceIds: [],
    };
  });
}

function buildChallengePairsFromEditor(
  value: string,
): ReportChallengeMitigationPair[] {
  return splitNonEmptyLines(value).map((line, index) => {
    const [challenge = "", ...mitigationParts] = splitPipeParts(line);

    return {
      id: `challenge-${index + 1}`,
      challenge: challenge || line,
      mitigation: mitigationParts.join(" | "),
    };
  });
}

function buildBulletsFromEditor(value: string) {
  return splitNonEmptyLines(value);
}

function formatTrackingIndicatorsForEditor(rows: ReportTrackingIndicatorRow[]) {
  return rows
    .map((row) =>
      formatPipeLine([
        row.activityIndicatorLabel,
        row.result,
        row.notes,
      ]),
    )
    .join("\n");
}

function formatSpecialProjectsForEditor(rows: ReportSpecialProjectRow[]) {
  return rows
    .map((row) =>
      formatPipeLine([
        row.projectTitle,
        row.status,
        row.reportLink,
        row.notes,
      ]),
    )
    .join("\n");
}

function formatVolunteerMandatesForEditor(rows: ReportVolunteerMandateRow[]) {
  return rows
    .map((row) =>
      formatPipeLine([
        row.volunteerName,
        row.quarterCompleted,
        formatSubmittedFlag(row.finalReportSubmitted),
        row.finalReportLink,
      ]),
    )
    .join("\n");
}

function formatVolunteerNarrativesForEditor(
  rows: ReportVolunteerNarrativeBlock[],
) {
  return rows
    .map((row) => formatPipeLine([row.volunteerName, row.keyAchievements]))
    .join("\n");
}

function formatChallengePairsForEditor(rows: ReportChallengeMitigationPair[]) {
  return rows
    .map((row) => formatPipeLine([row.challenge, row.mitigation]))
    .join("\n");
}

function formatBulletListForEditor(items: string[]) {
  return items.join("\n");
}

function buildThematicCardsFromEditor(
  editorContent: ReportBuilderEditorContent,
): ReportThematicActionCard[] {
  return THEMATIC_CARD_DEFINITIONS.map((definition) => ({
    themeKey: definition.key,
    title: definition.title,
    narrative:
      definition.key === "genderEquality"
        ? editorContent.section5GenderNarrative
        : definition.key === "advocacy"
          ? editorContent.section5AdvocacyNarrative
          : definition.key === "humanRights"
            ? editorContent.section5HumanRightsNarrative
            : definition.key === "environment"
              ? editorContent.section5EnvironmentNarrative
              : editorContent.section5InnovationNarrative,
    evidenceIds: [],
  }));
}

function normalizeThematicCards(
  cards: ReportThematicActionCard[],
): ReportThematicActionCard[] {
  const cardByKey = new Map(cards.map((card) => [card.themeKey, card] as const));

  return THEMATIC_CARD_DEFINITIONS.map((definition) => {
    const card = cardByKey.get(definition.key);

    return {
      themeKey: definition.key,
      title: card?.title || definition.title,
      narrative: card?.narrative || "",
      evidenceIds: card?.evidenceIds ?? [],
    };
  });
}

function getThematicNarrative(
  cards: ReportThematicActionCard[],
  themeKey: ReportThematicCardKey,
) {
  return cards.find((card) => card.themeKey === themeKey)?.narrative || "";
}

function parseLegacyReportEditorContentRecord(
  value: Record<string, Json>,
): ReportBuilderEditorContent {
  const fallback = createEmptyReportEditorContent();

  return {
    section1ExternalContext: readString(
      value.section1ExternalContext,
      fallback.section1ExternalContext,
    ),
    section1InternalContext: readString(
      value.section1InternalContext,
      fallback.section1InternalContext,
    ),
    section1EvidenceIds: readStringArray(value.section1EvidenceIds),
    section2TrackingIndicators: readString(
      value.section2TrackingIndicators,
      fallback.section2TrackingIndicators,
    ),
    section2EvidenceIds: readStringArray(value.section2EvidenceIds),
    section3SpecialProjects: readString(
      value.section3SpecialProjects,
      fallback.section3SpecialProjects,
    ),
    section3EvidenceIds: readStringArray(value.section3EvidenceIds),
    section4MandatesTable: readString(
      value.section4MandatesTable,
      fallback.section4MandatesTable,
    ),
    section4VolunteerNarrative: readString(
      value.section4VolunteerNarrative,
      fallback.section4VolunteerNarrative,
    ),
    section4EvidenceIds: readStringArray(value.section4EvidenceIds),
    section5GenderNarrative: readString(
      value.section5GenderNarrative,
      fallback.section5GenderNarrative,
    ),
    section5AdvocacyNarrative: readString(
      value.section5AdvocacyNarrative,
      fallback.section5AdvocacyNarrative,
    ),
    section5HumanRightsNarrative: readString(
      value.section5HumanRightsNarrative,
      fallback.section5HumanRightsNarrative,
    ),
    section5EnvironmentNarrative: readString(
      value.section5EnvironmentNarrative,
      fallback.section5EnvironmentNarrative,
    ),
    section5InnovationNarrative: readString(
      value.section5InnovationNarrative,
      fallback.section5InnovationNarrative,
    ),
    section5EvidenceIds: readStringArray(value.section5EvidenceIds),
    section6StoryTitle: readString(value.section6StoryTitle, fallback.section6StoryTitle),
    section6StoryNarrative: readString(
      value.section6StoryNarrative,
      fallback.section6StoryNarrative,
    ),
    section6StoryPhotoEvidenceId: readString(
      value.section6StoryPhotoEvidenceId,
      fallback.section6StoryPhotoEvidenceId,
    ),
    section6StoryPhotoCaption: readString(
      value.section6StoryPhotoCaption,
      fallback.section6StoryPhotoCaption,
    ),
    section6SecondStoryEnabled: readBoolean(
      value.section6SecondStoryEnabled,
      fallback.section6SecondStoryEnabled,
    ),
    section6SecondStoryTitle: readString(
      value.section6SecondStoryTitle,
      fallback.section6SecondStoryTitle,
    ),
    section6SecondStoryNarrative: readString(
      value.section6SecondStoryNarrative,
      fallback.section6SecondStoryNarrative,
    ),
    section7ObsUpdated: readBoolean(
      value.section7ObsUpdated,
      fallback.section7ObsUpdated,
    ),
    section7ObsLink: readString(value.section7ObsLink, fallback.section7ObsLink),
    section8ChallengesMitigations: readString(
      value.section8ChallengesMitigations,
      fallback.section8ChallengesMitigations,
    ),
    section8RecommendationsLessons: readString(
      value.section8RecommendationsLessons,
      fallback.section8RecommendationsLessons,
    ),
    section8EvidenceIds: readStringArray(value.section8EvidenceIds),
    section9LastQuarterUpdates: readString(
      value.section9LastQuarterUpdates,
      fallback.section9LastQuarterUpdates,
    ),
    section9NextQuarterPriorities: readString(
      value.section9NextQuarterPriorities,
      fallback.section9NextQuarterPriorities,
    ),
    section9EvidenceIds: readStringArray(value.section9EvidenceIds),
  };
}

function looksLikeStructuredReportContent(value: Record<string, Json>) {
  return (
    typeof value.country === "string" ||
    isRecord(value.section1) ||
    isRecord(value.section2) ||
    isRecord(value.section3) ||
    isRecord(value.section4) ||
    isRecord(value.section5) ||
    isRecord(value.section6) ||
    isRecord(value.section7) ||
    isRecord(value.section8) ||
    isRecord(value.section9)
  );
}

function readTrackingIndicatorRows(value: Json | undefined) {
  return readRecordArray(value).map((row, index) => ({
    id: readString(row.id, `tracking-indicator-${index + 1}`),
    activityIndicatorLabel: readString(row.activityIndicatorLabel),
    result: readString(row.result),
    notes: readString(row.notes),
    evidenceIds: readStringArray(row.evidenceIds),
  }));
}

function readSpecialProjectRows(value: Json | undefined) {
  return readRecordArray(value).map((row, index) => ({
    id: readString(row.id, `special-project-${index + 1}`),
    projectTitle: readString(row.projectTitle),
    status: normalizeSpecialProjectStatus(readString(row.status)),
    reportLink: readString(row.reportLink),
    notes: readString(row.notes),
  }));
}

function readVolunteerMandateRows(value: Json | undefined) {
  return readRecordArray(value).map((row, index) => ({
    id: readString(row.id, `volunteer-mandate-${index + 1}`),
    volunteerName: readString(row.volunteerName),
    quarterCompleted: readString(row.quarterCompleted),
    finalReportSubmitted: readBoolean(row.finalReportSubmitted),
    finalReportLink: readString(row.finalReportLink),
  }));
}

function readVolunteerNarrativeRows(value: Json | undefined) {
  return readRecordArray(value).map((row, index) => ({
    id: readString(row.id, `volunteer-narrative-${index + 1}`),
    volunteerName: readString(row.volunteerName),
    keyAchievements: readString(row.keyAchievements),
    evidenceIds: readStringArray(row.evidenceIds),
  }));
}

function readThematicCards(value: Json | undefined) {
  const cards = readRecordArray(value).map((row) => ({
    themeKey: readString(row.themeKey) as ReportThematicCardKey,
    title: readString(row.title),
    narrative: readString(row.narrative),
    evidenceIds: readStringArray(row.evidenceIds),
  }));

  return normalizeThematicCards(
    cards.filter(
      (card): card is ReportThematicActionCard =>
        THEMATIC_CARD_DEFINITIONS.some(
          (definition) => definition.key === card.themeKey,
        ),
    ),
  );
}

function readChallengePairs(value: Json | undefined) {
  return readRecordArray(value).map((row, index) => ({
    id: readString(row.id, `challenge-${index + 1}`),
    challenge: readString(row.challenge),
    mitigation: readString(row.mitigation),
  }));
}

export function buildStructuredReportContentFromEditorContent(
  editorContent: ReportBuilderEditorContent,
): ReportBuilderContent {
  return {
    country: REPORT_COUNTRY,
    section1: {
      externalContext: editorContent.section1ExternalContext,
      internalContext: editorContent.section1InternalContext,
      evidenceIds: editorContent.section1EvidenceIds,
    },
    section2: {
      rows: buildTrackingIndicatorRowsFromEditor(
        editorContent.section2TrackingIndicators,
      ),
      evidenceIds: editorContent.section2EvidenceIds,
    },
    section3: {
      rows: buildSpecialProjectRowsFromEditor(editorContent.section3SpecialProjects),
      evidenceIds: editorContent.section3EvidenceIds,
    },
    section4: {
      completedMandates: buildVolunteerMandatesFromEditor(
        editorContent.section4MandatesTable,
      ),
      volunteerNarratives: buildVolunteerNarrativesFromEditor(
        editorContent.section4VolunteerNarrative,
      ),
      evidenceIds: editorContent.section4EvidenceIds,
    },
    section5: {
      cards: buildThematicCardsFromEditor(editorContent),
      evidenceIds: editorContent.section5EvidenceIds,
    },
    section6: {
      primaryStory: {
        title: editorContent.section6StoryTitle,
        narrative: editorContent.section6StoryNarrative,
        photoEvidenceId: editorContent.section6StoryPhotoEvidenceId,
        photoCaption: editorContent.section6StoryPhotoCaption,
      },
      secondStoryEnabled: editorContent.section6SecondStoryEnabled,
      secondStory: {
        title: editorContent.section6SecondStoryTitle,
        narrative: editorContent.section6SecondStoryNarrative,
        photoEvidenceId: "",
        photoCaption: "",
      },
    },
    section7: {
      obsUpdated: editorContent.section7ObsUpdated,
      obsLink: editorContent.section7ObsLink,
    },
    section8: {
      pairs: buildChallengePairsFromEditor(
        editorContent.section8ChallengesMitigations,
      ),
      recommendations: buildBulletsFromEditor(
        editorContent.section8RecommendationsLessons,
      ),
      evidenceIds: editorContent.section8EvidenceIds,
    },
    section9: {
      lastQuarterUpdates: buildBulletsFromEditor(
        editorContent.section9LastQuarterUpdates,
      ),
      nextQuarterPriorities: buildBulletsFromEditor(
        editorContent.section9NextQuarterPriorities,
      ),
      evidenceIds: editorContent.section9EvidenceIds,
    },
  };
}

export function convertReportContentToEditorContent(
  content: ReportBuilderContent,
): ReportBuilderEditorContent {
  return {
    section1ExternalContext: content.section1.externalContext,
    section1InternalContext: content.section1.internalContext,
    section1EvidenceIds: content.section1.evidenceIds,
    section2TrackingIndicators: formatTrackingIndicatorsForEditor(
      content.section2.rows,
    ),
    section2EvidenceIds: content.section2.evidenceIds,
    section3SpecialProjects: formatSpecialProjectsForEditor(content.section3.rows),
    section3EvidenceIds: content.section3.evidenceIds,
    section4MandatesTable: formatVolunteerMandatesForEditor(
      content.section4.completedMandates,
    ),
    section4VolunteerNarrative: formatVolunteerNarrativesForEditor(
      content.section4.volunteerNarratives,
    ),
    section4EvidenceIds: content.section4.evidenceIds,
    section5GenderNarrative: getThematicNarrative(
      content.section5.cards,
      "genderEquality",
    ),
    section5AdvocacyNarrative: getThematicNarrative(
      content.section5.cards,
      "advocacy",
    ),
    section5HumanRightsNarrative: getThematicNarrative(
      content.section5.cards,
      "humanRights",
    ),
    section5EnvironmentNarrative: getThematicNarrative(
      content.section5.cards,
      "environment",
    ),
    section5InnovationNarrative: getThematicNarrative(
      content.section5.cards,
      "innovation",
    ),
    section5EvidenceIds: content.section5.evidenceIds,
    section6StoryTitle: content.section6.primaryStory.title,
    section6StoryNarrative: content.section6.primaryStory.narrative,
    section6StoryPhotoEvidenceId: content.section6.primaryStory.photoEvidenceId,
    section6StoryPhotoCaption: content.section6.primaryStory.photoCaption,
    section6SecondStoryEnabled: content.section6.secondStoryEnabled,
    section6SecondStoryTitle: content.section6.secondStory.title,
    section6SecondStoryNarrative: content.section6.secondStory.narrative,
    section7ObsUpdated: content.section7.obsUpdated,
    section7ObsLink: content.section7.obsLink,
    section8ChallengesMitigations: formatChallengePairsForEditor(
      content.section8.pairs,
    ),
    section8RecommendationsLessons: formatBulletListForEditor(
      content.section8.recommendations,
    ),
    section8EvidenceIds: content.section8.evidenceIds,
    section9LastQuarterUpdates: formatBulletListForEditor(
      content.section9.lastQuarterUpdates,
    ),
    section9NextQuarterPriorities: formatBulletListForEditor(
      content.section9.nextQuarterPriorities,
    ),
    section9EvidenceIds: content.section9.evidenceIds,
  };
}

export function parseReportFiltersJson(
  value: Json | null | undefined,
  quarter: QuarterLabel,
  year: number,
) {
  const fallback = createDefaultReportFilters(quarter, year);

  if (!isRecord(value)) {
    return fallback;
  }

  return {
    startDate: readString(value.startDate, fallback.startDate),
    endDate: readString(value.endDate, fallback.endDate),
    partnerIds: readStringArray(value.partnerIds),
    themeIds: readStringArray(value.themeIds),
  } satisfies ReportBuilderFilters;
}

export function parseReportContentJson(value: Json | null | undefined) {
  const fallback = createEmptyReportContent();

  if (!isRecord(value)) {
    return fallback;
  }

  if (!looksLikeStructuredReportContent(value)) {
    return buildStructuredReportContentFromEditorContent(
      parseLegacyReportEditorContentRecord(value),
    );
  }

  const section1 = isRecord(value.section1) ? value.section1 : {};
  const section2 = isRecord(value.section2) ? value.section2 : {};
  const section3 = isRecord(value.section3) ? value.section3 : {};
  const section4 = isRecord(value.section4) ? value.section4 : {};
  const section5 = isRecord(value.section5) ? value.section5 : {};
  const section6 = isRecord(value.section6) ? value.section6 : {};
  const section7 = isRecord(value.section7) ? value.section7 : {};
  const section8 = isRecord(value.section8) ? value.section8 : {};
  const section9 = isRecord(value.section9) ? value.section9 : {};

  const section6PrimaryStory = isRecord(section6.primaryStory)
    ? section6.primaryStory
    : {};
  const section6SecondStory = isRecord(section6.secondStory)
    ? section6.secondStory
    : {};

  return {
    country: readString(value.country, fallback.country),
    section1: {
      externalContext: readString(
        section1.externalContext,
        fallback.section1.externalContext,
      ),
      internalContext: readString(
        section1.internalContext,
        fallback.section1.internalContext,
      ),
      evidenceIds: readStringArray(section1.evidenceIds),
    },
    section2: {
      rows: readTrackingIndicatorRows(section2.rows),
      evidenceIds: readStringArray(section2.evidenceIds),
    },
    section3: {
      rows: readSpecialProjectRows(section3.rows),
      evidenceIds: readStringArray(section3.evidenceIds),
    },
    section4: {
      completedMandates: readVolunteerMandateRows(section4.completedMandates),
      volunteerNarratives: readVolunteerNarrativeRows(section4.volunteerNarratives),
      evidenceIds: readStringArray(section4.evidenceIds),
    },
    section5: {
      cards: readThematicCards(section5.cards),
      evidenceIds: readStringArray(section5.evidenceIds),
    },
    section6: {
      primaryStory: {
        title: readString(
          section6PrimaryStory.title,
          fallback.section6.primaryStory.title,
        ),
        narrative: readString(
          section6PrimaryStory.narrative,
          fallback.section6.primaryStory.narrative,
        ),
        photoEvidenceId: readString(
          section6PrimaryStory.photoEvidenceId,
          fallback.section6.primaryStory.photoEvidenceId,
        ),
        photoCaption: readString(
          section6PrimaryStory.photoCaption,
          fallback.section6.primaryStory.photoCaption,
        ),
      },
      secondStoryEnabled: readBoolean(
        section6.secondStoryEnabled,
        fallback.section6.secondStoryEnabled,
      ),
      secondStory: {
        title: readString(
          section6SecondStory.title,
          fallback.section6.secondStory.title,
        ),
        narrative: readString(
          section6SecondStory.narrative,
          fallback.section6.secondStory.narrative,
        ),
        photoEvidenceId: readString(
          section6SecondStory.photoEvidenceId,
          fallback.section6.secondStory.photoEvidenceId,
        ),
        photoCaption: readString(
          section6SecondStory.photoCaption,
          fallback.section6.secondStory.photoCaption,
        ),
      },
    },
    section7: {
      obsUpdated: readBoolean(
        section7.obsUpdated,
        fallback.section7.obsUpdated,
      ),
      obsLink: readString(section7.obsLink, fallback.section7.obsLink),
    },
    section8: {
      pairs: readChallengePairs(section8.pairs),
      recommendations: readStringArray(section8.recommendations),
      evidenceIds: readStringArray(section8.evidenceIds),
    },
    section9: {
      lastQuarterUpdates: readStringArray(section9.lastQuarterUpdates),
      nextQuarterPriorities: readStringArray(section9.nextQuarterPriorities),
      evidenceIds: readStringArray(section9.evidenceIds),
    },
  } satisfies ReportBuilderContent;
}

export function parseReportEditorContentJson(value: Json | null | undefined) {
  const fallback = createEmptyReportEditorContent();

  if (!isRecord(value)) {
    return fallback;
  }

  if (!looksLikeStructuredReportContent(value)) {
    return parseLegacyReportEditorContentRecord(value);
  }

  return convertReportContentToEditorContent(parseReportContentJson(value));
}

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function hasAnyText(values: string[]) {
  return values.some((value) => hasText(value));
}

export function countStartedReportSections(content: ReportBuilderContent) {
  const started = [
    hasText(content.section1.externalContext) ||
      hasText(content.section1.internalContext) ||
      content.section1.evidenceIds.length > 0,
    content.section2.rows.length > 0 || content.section2.evidenceIds.length > 0,
    content.section3.rows.length > 0 || content.section3.evidenceIds.length > 0,
    content.section4.completedMandates.length > 0 ||
      content.section4.volunteerNarratives.length > 0 ||
      content.section4.evidenceIds.length > 0,
    content.section5.cards.some((card) => hasText(card.narrative)) ||
      content.section5.cards.some((card) => card.evidenceIds.length > 0) ||
      content.section5.evidenceIds.length > 0,
    hasText(content.section6.primaryStory.title) ||
      hasText(content.section6.primaryStory.narrative) ||
      hasText(content.section6.primaryStory.photoEvidenceId) ||
      hasText(content.section6.primaryStory.photoCaption) ||
      content.section6.secondStoryEnabled ||
      hasText(content.section6.secondStory.title) ||
      hasText(content.section6.secondStory.narrative) ||
      hasText(content.section6.secondStory.photoEvidenceId) ||
      hasText(content.section6.secondStory.photoCaption),
    content.section7.obsUpdated || hasText(content.section7.obsLink),
    content.section8.pairs.length > 0 ||
      hasAnyText(content.section8.recommendations) ||
      content.section8.evidenceIds.length > 0,
    hasAnyText(content.section9.lastQuarterUpdates) ||
      hasAnyText(content.section9.nextQuarterPriorities) ||
      content.section9.evidenceIds.length > 0,
  ];

  return started.filter(Boolean).length;
}
