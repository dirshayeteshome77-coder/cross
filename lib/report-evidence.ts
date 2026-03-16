import type {
  DatabaseEvidenceType,
  EvidenceItemReportSectionRow,
  ReportSectionRow,
} from "@/lib/supabase/types";
import type { ReportBuilderContent } from "@/lib/reports";

export type SectionEvidenceKey =
  | "section1EvidenceIds"
  | "section2EvidenceIds"
  | `section2RowEvidenceIds:${string}`
  | "section3EvidenceIds"
  | `section4NarrativeEvidenceIds:${string}`
  | "section4EvidenceIds"
  | "section5GenderEqualityEvidenceIds"
  | "section5AdvocacyEvidenceIds"
  | "section5HumanRightsEvidenceIds"
  | "section5EnvironmentEvidenceIds"
  | "section5InnovationEvidenceIds"
  | "section5EvidenceIds"
  | "section6StoryPhotoEvidenceId"
  | "section6SecondStoryPhotoEvidenceId"
  | "section8EvidenceIds"
  | "section9EvidenceIds";

export type ScopedEvidenceOption = {
  id: string;
  evidence_type: DatabaseEvidenceType;
};

type StaticSectionEvidenceKey = Exclude<
  SectionEvidenceKey,
  `section2RowEvidenceIds:${string}` | `section4NarrativeEvidenceIds:${string}`
>;

const SECTION_SORT_ORDER_BY_KEY: Record<StaticSectionEvidenceKey, number> = {
  section1EvidenceIds: 1,
  section2EvidenceIds: 2,
  section3EvidenceIds: 3,
  section4EvidenceIds: 4,
  section5GenderEqualityEvidenceIds: 5,
  section5AdvocacyEvidenceIds: 5,
  section5HumanRightsEvidenceIds: 5,
  section5EnvironmentEvidenceIds: 5,
  section5InnovationEvidenceIds: 5,
  section5EvidenceIds: 5,
  section6StoryPhotoEvidenceId: 6,
  section6SecondStoryPhotoEvidenceId: 6,
  section8EvidenceIds: 8,
  section9EvidenceIds: 9,
};

export function getSection2RowEvidenceKey(rowId: string): SectionEvidenceKey {
  return `section2RowEvidenceIds:${rowId}`;
}

export function getSection4NarrativeEvidenceKey(
  rowId: string,
): SectionEvidenceKey {
  return `section4NarrativeEvidenceIds:${rowId}`;
}

export function getSection5EvidenceKey(
  themeKey:
    | "genderEquality"
    | "advocacy"
    | "humanRights"
    | "environment"
    | "innovation",
): SectionEvidenceKey {
  if (themeKey === "genderEquality") {
    return "section5GenderEqualityEvidenceIds";
  }

  if (themeKey === "advocacy") {
    return "section5AdvocacyEvidenceIds";
  }

  if (themeKey === "humanRights") {
    return "section5HumanRightsEvidenceIds";
  }

  if (themeKey === "environment") {
    return "section5EnvironmentEvidenceIds";
  }

  return "section5InnovationEvidenceIds";
}

export function buildSelectedEvidenceIdsBySection(
  content: ReportBuilderContent,
): Record<SectionEvidenceKey, string[]> {
  return {
    section1EvidenceIds: content.section1.evidenceIds,
    section2EvidenceIds: content.section2.evidenceIds,
    ...Object.fromEntries(
      content.section2.rows.map((row) => [
        getSection2RowEvidenceKey(row.id),
        row.evidenceIds,
      ]),
    ),
    section3EvidenceIds: content.section3.evidenceIds,
    ...Object.fromEntries(
      content.section4.volunteerNarratives.map((row) => [
        getSection4NarrativeEvidenceKey(row.id),
        row.evidenceIds,
      ]),
    ),
    section4EvidenceIds: content.section4.evidenceIds,
    section5GenderEqualityEvidenceIds:
      content.section5.cards.find((card) => card.themeKey === "genderEquality")
        ?.evidenceIds ?? [],
    section5AdvocacyEvidenceIds:
      content.section5.cards.find((card) => card.themeKey === "advocacy")
        ?.evidenceIds ?? [],
    section5HumanRightsEvidenceIds:
      content.section5.cards.find((card) => card.themeKey === "humanRights")
        ?.evidenceIds ?? [],
    section5EnvironmentEvidenceIds:
      content.section5.cards.find((card) => card.themeKey === "environment")
        ?.evidenceIds ?? [],
    section5InnovationEvidenceIds:
      content.section5.cards.find((card) => card.themeKey === "innovation")
        ?.evidenceIds ?? [],
    section5EvidenceIds: content.section5.evidenceIds,
    section6StoryPhotoEvidenceId: content.section6.primaryStory.photoEvidenceId
      ? [content.section6.primaryStory.photoEvidenceId]
      : [],
    section6SecondStoryPhotoEvidenceId:
      content.section6.secondStoryEnabled &&
      content.section6.secondStory.photoEvidenceId
        ? [content.section6.secondStory.photoEvidenceId]
        : [],
    section8EvidenceIds: content.section8.evidenceIds,
    section9EvidenceIds: content.section9.evidenceIds,
  };
}

export function collectUsedEvidenceIdsFromReportContent(
  content: ReportBuilderContent,
) {
  return collectSelectedEvidenceIds(buildSelectedEvidenceIdsBySection(content));
}

export function collectSelectedEvidenceIds(
  selectedIdsByKey: Record<SectionEvidenceKey, string[]>,
) {
  const seen = new Set<string>();
  const orderedIds: string[] = [];

  for (const ids of Object.values(selectedIdsByKey)) {
    for (const id of ids) {
      if (!id || seen.has(id)) {
        continue;
      }

      seen.add(id);
      orderedIds.push(id);
    }
  }

  return orderedIds;
}

function dedupeEvidenceOptions<T extends { id: string }>(rows: T[]) {
  const seen = new Set<string>();

  return rows.filter((row) => {
    if (seen.has(row.id)) {
      return false;
    }

    seen.add(row.id);
    return true;
  });
}

function getSectionSortOrder(key: SectionEvidenceKey) {
  if (key.startsWith("section2RowEvidenceIds:")) {
    return 2;
  }

  if (key.startsWith("section4NarrativeEvidenceIds:")) {
    return 4;
  }

  return SECTION_SORT_ORDER_BY_KEY[key as StaticSectionEvidenceKey];
}

export function buildSectionScopedEvidenceOptions<T extends ScopedEvidenceOption>(
  input: {
    evidenceOptions: T[];
    reportSections: ReportSectionRow[];
    mappings: EvidenceItemReportSectionRow[];
    selectedIdsByKey: Record<SectionEvidenceKey, string[]>;
  },
) {
  const evidenceById = new Map(
    input.evidenceOptions.map((row) => [row.id, row] as const),
  );
  const reportSectionIdBySortOrder = new Map(
    input.reportSections.map((row) => [row.sort_order, row.id] as const),
  );
  const evidenceIdsByReportSectionId = new Map<string, Set<string>>();

  for (const mapping of input.mappings) {
    const existing = evidenceIdsByReportSectionId.get(mapping.report_section_id);

    if (existing) {
      existing.add(mapping.evidence_item_id);
      continue;
    }

    evidenceIdsByReportSectionId.set(
      mapping.report_section_id,
      new Set([mapping.evidence_item_id]),
    );
  }

  return Object.fromEntries(
    Object.entries(input.selectedIdsByKey).map(([key, selectedIds]) => {
      const typedKey = key as SectionEvidenceKey;
      const sortOrder = getSectionSortOrder(typedKey);
      const reportSectionId = reportSectionIdBySortOrder.get(sortOrder);
      const mappedEvidenceIds = reportSectionId
        ? evidenceIdsByReportSectionId.get(reportSectionId)
        : null;
      const scopedRows =
        mappedEvidenceIds && mappedEvidenceIds.size > 0
          ? input.evidenceOptions.filter((row) => mappedEvidenceIds.has(row.id))
          : input.evidenceOptions;
      const selectedRows = selectedIds
        .map((id) => evidenceById.get(id))
        .filter((row): row is T => !!row);
      const mergedRows = dedupeEvidenceOptions([...scopedRows, ...selectedRows]);
      const filteredRows =
        typedKey === "section6StoryPhotoEvidenceId" ||
        typedKey === "section6SecondStoryPhotoEvidenceId"
          ? mergedRows.filter((row) => row.evidence_type === "photo")
          : mergedRows;

      return [typedKey, filteredRows];
    }),
  ) as Record<SectionEvidenceKey, T[]>;
}
