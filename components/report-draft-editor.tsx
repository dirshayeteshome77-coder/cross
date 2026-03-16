"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  countStartedReportSections,
  countWords,
  createDefaultReportFilters,
  createEmptyReportContent,
  getQuarterDateRange,
  parseReportContentJson,
  parseReportFiltersJson,
  QUARTER_OPTIONS,
  REPORT_COUNTRY,
  REPORT_TITLE,
  SUCCESS_STORY_WORD_LIMIT,
  validateReportContent,
  validateReportFilters,
  type ReportBuilderContent,
  type ReportBuilderFilters,
} from "@/lib/reports";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import {
  getSection2RowEvidenceKey,
  getSection4NarrativeEvidenceKey,
  buildSectionScopedEvidenceOptions,
  buildSelectedEvidenceIdsBySection,
  collectUsedEvidenceIdsFromReportContent,
  getSection5EvidenceKey,
  type SectionEvidenceKey,
} from "@/lib/report-evidence";
import {
  DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
  filterReportEvidenceBrowserOptions,
  paginateReportEvidenceBrowserOptions,
  type ReportEvidenceBrowserState,
} from "@/lib/report-evidence-browser";
import { createReportHtmlExport } from "@/lib/report-export";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  DatabaseEvidenceType,
  EvidenceItemReportSectionRow,
  Json,
  QuarterLabel,
  ReportDraftRow,
  ReportSectionRow,
  TaxonomyRow,
} from "@/lib/supabase/types";

type ReportDraftEditorProps = {
  draftId: string;
};

type EvidenceJoinedName = {
  name: string;
};

type EvidenceOptionRow = {
  id: string;
  title: string;
  evidence_type: DatabaseEvidenceType;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  verified: boolean;
  partner_id: string;
  theme_id: string;
  partner_name?: string;
  theme_name?: string;
};

type JoinedEvidenceOptionRow = EvidenceOptionRow & {
  partner?: EvidenceJoinedName | EvidenceJoinedName[] | null;
  theme?: EvidenceJoinedName | EvidenceJoinedName[] | null;
};

const REPORT_EVIDENCE_SELECT = `
  id,
  title,
  evidence_type,
  event_date,
  quarter,
  year,
  verified,
  partner_id,
  theme_id,
  partner:partners(name),
  theme:themes(name)
`;

const REPORT_EVIDENCE_BATCH_SIZE = 500;

function readSelectedValues(event: React.ChangeEvent<HTMLSelectElement>) {
  return Array.from(event.target.selectedOptions).map((option) => option.value);
}

function firstJoinedName(
  value: EvidenceJoinedName | EvidenceJoinedName[] | null | undefined,
) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0]?.name : value.name;
}

function sortTaxonomyRowsByName<T extends { name: string }>(rows: T[]) {
  return [...rows].sort((left, right) => left.name.localeCompare(right.name));
}

function formatTaxonomyOptionLabel(name: string, active: boolean) {
  return active ? name : `${name} (inactive)`;
}

function formatDisplayDate(value: string) {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "Not set";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function createRowId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function updateArrayItem<T extends { id: string }, K extends keyof T>(
  items: T[],
  itemId: string,
  key: K,
  value: T[K],
) {
  return items.map((item) =>
    item.id === itemId ? { ...item, [key]: value } : item,
  );
}

function removeArrayItem<T extends { id: string }>(items: T[], itemId: string) {
  return items.filter((item) => item.id !== itemId);
}

function updateStringListItem(items: string[], index: number, value: string) {
  return items.map((item, itemIndex) => (itemIndex === index ? value : item));
}

function removeStringListItem(items: string[], index: number) {
  return items.filter((_, itemIndex) => itemIndex !== index);
}

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function hasAnyText(values: string[]) {
  return values.some((value) => hasText(value));
}

function downloadFile(filename: string, body: string, type: string) {
  const blob = new Blob([body], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.click();

  URL.revokeObjectURL(url);
}

function downloadHtml(filename: string, html: string) {
  downloadFile(filename, html, "text/html;charset=utf-8");
}

function mapJoinedEvidenceOptionRows(rows: JoinedEvidenceOptionRow[]) {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    evidence_type: row.evidence_type,
    event_date: row.event_date,
    quarter: row.quarter,
    year: row.year,
    verified: row.verified,
    partner_id: row.partner_id,
    theme_id: row.theme_id,
    partner_name: firstJoinedName(row.partner),
    theme_name: firstJoinedName(row.theme),
  }));
}

function dedupeEvidenceOptionRows(rows: EvidenceOptionRow[]) {
  const seen = new Set<string>();

  return rows.filter((row) => {
    if (seen.has(row.id)) {
      return false;
    }

    seen.add(row.id);
    return true;
  });
}

function dedupeEvidenceMappings(rows: EvidenceItemReportSectionRow[]) {
  const seen = new Set<string>();

  return rows.filter((row) => {
    const key = `${row.evidence_item_id}:${row.report_section_id}`;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function createDefaultEvidenceBrowserStateMap(): Record<
  string,
  ReportEvidenceBrowserState
> {
  return {
    section1EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section2EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section3EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section4EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5GenderEqualityEvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5AdvocacyEvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5HumanRightsEvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5EnvironmentEvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5InnovationEvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section5EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section6StoryPhotoEvidenceId: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section6SecondStoryPhotoEvidenceId: {
      ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE,
    },
    section8EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
    section9EvidenceIds: { ...DEFAULT_REPORT_EVIDENCE_BROWSER_STATE },
  };
}

function updateSelectedEvidenceIds(
  currentIds: string[],
  evidenceId: string,
  checked: boolean,
  selectionMode: "multiple" | "single",
) {
  if (selectionMode === "single") {
    return checked ? [evidenceId] : [];
  }

  if (checked && !currentIds.includes(evidenceId)) {
    return [...currentIds, evidenceId];
  }

  if (!checked && currentIds.includes(evidenceId)) {
    return currentIds.filter((id) => id !== evidenceId);
  }

  return currentIds;
}

async function fetchReportEvidenceScopeRows(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  startDate: string;
  endDate: string;
  partnerIds: string[];
  themeIds: string[];
}) {
  const rows: EvidenceOptionRow[] = [];
  let totalCount = 0;
  let from = 0;

  while (true) {
    let query =
      from === 0
        ? input.supabase
            .from("evidence_items")
            .select(REPORT_EVIDENCE_SELECT, { count: "exact" })
        : input.supabase.from("evidence_items").select(REPORT_EVIDENCE_SELECT);

    query = query
      .gte("event_date", input.startDate)
      .lte("event_date", input.endDate)
      .order("verified", { ascending: false })
      .order("event_date", { ascending: false })
      .range(from, from + REPORT_EVIDENCE_BATCH_SIZE - 1);

    if (input.partnerIds.length > 0) {
      query = query.in("partner_id", input.partnerIds);
    }

    if (input.themeIds.length > 0) {
      query = query.in("theme_id", input.themeIds);
    }

    const result = await query;

    if (result.error) {
      throw new Error(result.error.message);
    }

    const batchRows = mapJoinedEvidenceOptionRows(
      (result.data ?? []) as unknown as JoinedEvidenceOptionRow[],
    );

    rows.push(...batchRows);

    if (from === 0) {
      totalCount = result.count ?? batchRows.length;
    }

    if (
      batchRows.length < REPORT_EVIDENCE_BATCH_SIZE ||
      rows.length >= totalCount
    ) {
      break;
    }

    from += REPORT_EVIDENCE_BATCH_SIZE;
  }

  return {
    rows,
    count: totalCount,
  };
}

async function fetchReportEvidenceRowsByIds(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  evidenceIds: string[];
}) {
  if (input.evidenceIds.length === 0) {
    return [];
  }

  const result = await input.supabase
    .from("evidence_items")
    .select(REPORT_EVIDENCE_SELECT)
    .in("id", input.evidenceIds);

  if (result.error) {
    throw new Error(result.error.message);
  }

  return mapJoinedEvidenceOptionRows(
    (result.data ?? []) as unknown as JoinedEvidenceOptionRow[],
  );
}

async function fetchReportEvidenceMappingsByIds(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  evidenceIds: string[];
}) {
  if (input.evidenceIds.length === 0) {
    return [] as EvidenceItemReportSectionRow[];
  }

  const result = await input.supabase
    .from("evidence_item_report_sections")
    .select("evidence_item_id, report_section_id")
    .in("evidence_item_id", input.evidenceIds);

  if (result.error) {
    throw new Error(result.error.message);
  }

  return (result.data ?? []) as EvidenceItemReportSectionRow[];
}

export function ReportDraftEditor({ draftId }: ReportDraftEditorProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [quarter, setQuarter] = useState<QuarterLabel>("Q1");
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [filters, setFilters] = useState<ReportBuilderFilters>(
    createDefaultReportFilters("Q1", new Date().getFullYear()),
  );
  const [content, setContent] = useState<ReportBuilderContent>(
    createEmptyReportContent(),
  );
  const [partners, setPartners] = useState<TaxonomyRow[]>([]);
  const [themes, setThemes] = useState<TaxonomyRow[]>([]);
  const [reportSections, setReportSections] = useState<ReportSectionRow[]>([]);
  const [evidenceOptions, setEvidenceOptions] = useState<EvidenceOptionRow[]>([]);
  const [evidenceMappings, setEvidenceMappings] = useState<
    EvidenceItemReportSectionRow[]
  >([]);
  const [scopeEvidenceCount, setScopeEvidenceCount] = useState(0);
  const [evidenceBrowsers, setEvidenceBrowsers] = useState<
    Record<string, ReportEvidenceBrowserState>
  >(createDefaultEvidenceBrowserStateMap);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEvidenceLoading, setIsEvidenceLoading] = useState(false);
  const [isEvidenceVisible, setIsEvidenceVisible] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [draftMeta, setDraftMeta] = useState<{
    createdAt: string | null;
    updatedAt: string | null;
  }>({
    createdAt: null,
    updatedAt: null,
  });

  const evidenceById = useMemo(
    () => new Map(evidenceOptions.map((row) => [row.id, row])),
    [evidenceOptions],
  );
  const selectedEvidenceIdsByKey = useMemo(
    () => buildSelectedEvidenceIdsBySection(content),
    [content],
  );
  const usedEvidenceIds = useMemo(
    () => collectUsedEvidenceIdsFromReportContent(content),
    [content],
  );
  const sectionsStarted = useMemo(() => countStartedReportSections(content), [content]);
  const sectionsProgressPercent = useMemo(
    () => Math.min(100, Math.max(0, (sectionsStarted / 9) * 100)),
    [sectionsStarted],
  );
  const usedEvidenceRows = useMemo(
    () =>
      usedEvidenceIds
        .map((id) => evidenceById.get(id))
        .filter((row): row is EvidenceOptionRow => !!row),
    [evidenceById, usedEvidenceIds],
  );
  const missingUsedEvidenceIds = useMemo(
    () => usedEvidenceIds.filter((id) => !evidenceById.has(id)),
    [evidenceById, usedEvidenceIds],
  );
  const submissionReadiness = useMemo(() => {
    const filtersError = validateReportFilters(filters);
    const contentError = validateReportContent(content);
    const unverifiedUsedEvidence = usedEvidenceRows.filter((row) => !row.verified);

    const section1Ok =
      hasText(content.section1.externalContext) ||
      hasText(content.section1.internalContext) ||
      content.section1.evidenceIds.length > 0;

    const section2HasRow = content.section2.rows.some(
      (row) =>
        hasText(row.activityIndicatorLabel) ||
        hasText(row.result) ||
        hasText(row.notes) ||
        row.evidenceIds.length > 0,
    );
    const section2Ok = section2HasRow || content.section2.evidenceIds.length > 0;

    const section3HasRow = content.section3.rows.some(
      (row) =>
        hasText(row.projectTitle) ||
        hasText(row.status) ||
        hasText(row.reportLink) ||
        hasText(row.notes),
    );
    const section3Ok = section3HasRow || content.section3.evidenceIds.length > 0;

    const section4HasMandate = content.section4.completedMandates.some(
      (row) =>
        hasText(row.volunteerName) ||
        hasText(row.quarterCompleted) ||
        hasText(row.finalReportLink) ||
        row.finalReportSubmitted,
    );
    const section4HasNarrative = content.section4.volunteerNarratives.some(
      (row) =>
        hasText(row.volunteerName) ||
        hasText(row.keyAchievements) ||
        row.evidenceIds.length > 0,
    );
    const section4Ok =
      section4HasMandate ||
      section4HasNarrative ||
      content.section4.evidenceIds.length > 0;

    const section5Ok =
      content.section5.cards.some(
        (card) => hasText(card.narrative) || card.evidenceIds.length > 0,
      ) || content.section5.evidenceIds.length > 0;

    const section6Ok =
      hasText(content.section6.primaryStory.title) &&
      hasText(content.section6.primaryStory.narrative);

    const section6SecondOk =
      !content.section6.secondStoryEnabled ||
      (hasText(content.section6.secondStory.title) &&
        hasText(content.section6.secondStory.narrative));

    const section7Ok =
      content.section7.obsUpdated || hasText(content.section7.obsLink);

    const section8HasPair = content.section8.pairs.some(
      (pair) => hasText(pair.challenge) || hasText(pair.mitigation),
    );
    const section8Ok =
      section8HasPair ||
      hasAnyText(content.section8.recommendations) ||
      content.section8.evidenceIds.length > 0;

    const section9Ok =
      hasAnyText(content.section9.lastQuarterUpdates) ||
      hasAnyText(content.section9.nextQuarterPriorities) ||
      content.section9.evidenceIds.length > 0;

    const primaryPhotoOk =
      hasText(content.section6.primaryStory.photoEvidenceId) &&
      hasText(content.section6.primaryStory.photoCaption);

    const secondPhotoOk =
      !content.section6.secondStoryEnabled ||
      (hasText(content.section6.secondStory.photoEvidenceId) &&
        hasText(content.section6.secondStory.photoCaption));

    const requiredChecks: Array<{
      key: string;
      label: string;
      ok: boolean;
      hint?: string;
      anchor?: string;
    }> = [
      {
        key: "filters",
        label: "Header date range is valid",
        ok: !filtersError,
        hint: filtersError ?? undefined,
      },
      {
        key: "wordLimit",
        label: "Success story word limit is valid",
        ok: !contentError,
        hint: contentError ?? undefined,
        anchor: "#report-section-6",
      },
      {
        key: "evidenceLoaded",
        label: "All selected evidence can be loaded in the current scope",
        ok: missingUsedEvidenceIds.length === 0,
        hint:
          missingUsedEvidenceIds.length > 0
            ? `Missing: ${missingUsedEvidenceIds.join(", ")}`
            : undefined,
      },
      {
        key: "evidenceVerified",
        label: "All attached evidence is verified",
        ok: unverifiedUsedEvidence.length === 0,
        hint:
          unverifiedUsedEvidence.length > 0
            ? `${unverifiedUsedEvidence.length} unverified evidence item(s) attached.`
            : undefined,
      },
      {
        key: "section1",
        label: "Section 1 has content",
        ok: section1Ok,
        anchor: "#report-section-1",
      },
      {
        key: "section2",
        label: "Section 2 has content",
        ok: section2Ok,
        anchor: "#report-section-2",
      },
      {
        key: "section6",
        label: "Section 6 has a story title and narrative",
        ok: section6Ok,
        anchor: "#report-section-6",
      },
      {
        key: "section6Second",
        label: "Second success story is complete (when enabled)",
        ok: section6SecondOk,
        anchor: "#report-section-6",
      },
      {
        key: "section8",
        label: "Section 8 has content",
        ok: section8Ok,
        anchor: "#report-section-8",
      },
      {
        key: "section9",
        label: "Section 9 has content",
        ok: section9Ok,
        anchor: "#report-section-9",
      },
    ];

    const recommendedChecks: Array<{
      key: string;
      label: string;
      ok: boolean;
      hint?: string;
      anchor?: string;
    }> = [
      {
        key: "section3",
        label: "Section 3 has content (if applicable)",
        ok: section3Ok,
        anchor: "#report-section-3",
      },
      {
        key: "section4",
        label: "Section 4 has content (if applicable)",
        ok: section4Ok,
        anchor: "#report-section-4",
      },
      {
        key: "section5",
        label: "Section 5 has content (if applicable)",
        ok: section5Ok,
        anchor: "#report-section-5",
      },
      {
        key: "section7",
        label: "Section 7 has OBS confirmation or link (if applicable)",
        ok: section7Ok,
        anchor: "#report-section-7",
      },
      {
        key: "storyPhoto",
        label: "Success story photo and caption selected",
        ok: primaryPhotoOk,
        anchor: "#report-section-6",
      },
      {
        key: "secondStoryPhoto",
        label: "Second success story photo and caption selected (when enabled)",
        ok: secondPhotoOk,
        anchor: "#report-section-6",
      },
    ];

    return {
      isReadyToSubmit: requiredChecks.every((check) => check.ok),
      requiredChecks,
      recommendedChecks,
    };
  }, [content, filters, missingUsedEvidenceIds, usedEvidenceRows]);
  const isExportUnlocked = submissionReadiness.isReadyToSubmit;

  useEffect(() => {
    if (isExportUnlocked) {
      setExportError(null);
    }
  }, [isExportUnlocked]);
  const sectionEvidenceOptions = useMemo(
    () =>
      buildSectionScopedEvidenceOptions({
        evidenceOptions,
        reportSections,
        mappings: evidenceMappings,
        selectedIdsByKey: selectedEvidenceIdsByKey,
      }),
    [evidenceMappings, evidenceOptions, reportSections, selectedEvidenceIdsByKey],
  );

  const successStoryWordCount = useMemo(
    () => countWords(content.section6.primaryStory.narrative),
    [content.section6.primaryStory.narrative],
  );
  const secondSuccessStoryWordCount = useMemo(
    () => countWords(content.section6.secondStory.narrative),
    [content.section6.secondStory.narrative],
  );
  const reportCountryLabel = content.country.trim() || REPORT_COUNTRY;

  const loadDraft = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setSaveSuccess(null);

    try {
      const [draftResult, partnersResult, themesResult, reportSectionsResult] =
        await Promise.all([
        supabase
          .from("report_drafts")
          .select("id, quarter, year, filters_json, content_json, created_at, updated_at")
          .eq("id", draftId)
          .single(),
        supabase
          .from("partners")
          .select("id, name, active, created_at")
          .eq("active", true)
          .order("name"),
        supabase
          .from("themes")
          .select("id, name, active, created_at")
          .eq("active", true)
          .order("name"),
        supabase
          .from("report_sections")
          .select("id, name, active, sort_order, created_at")
          .eq("active", true)
          .order("sort_order")
          .order("name"),
        ]);

      const queryError =
        draftResult.error ||
        partnersResult.error ||
        themesResult.error ||
        reportSectionsResult.error;

      if (queryError) {
        throw new Error(queryError.message);
      }

      const draft = draftResult.data as ReportDraftRow | null;

      if (!draft) {
        throw new Error("Report draft was not found.");
      }

      const parsedFilters = parseReportFiltersJson(
        draft.filters_json,
        draft.quarter,
        draft.year,
      );
      const parsedContent = parseReportContentJson(draft.content_json);
      const activePartners = partnersResult.data ?? [];
      const activeThemes = themesResult.data ?? [];
      const missingPartnerIds = parsedFilters.partnerIds.filter(
        (partnerId) => !activePartners.some((partner) => partner.id === partnerId),
      );
      const missingThemeIds = parsedFilters.themeIds.filter(
        (themeId) => !activeThemes.some((theme) => theme.id === themeId),
      );
      let mergedPartners = activePartners;
      let mergedThemes = activeThemes;

      if (missingPartnerIds.length > 0) {
        const inactivePartnersResult = await supabase
          .from("partners")
          .select("id, name, active, created_at")
          .in("id", missingPartnerIds);

        if (inactivePartnersResult.error) {
          throw new Error(inactivePartnersResult.error.message);
        }

        mergedPartners = sortTaxonomyRowsByName([
          ...activePartners,
          ...(inactivePartnersResult.data ?? []),
        ]);
      }

      if (missingThemeIds.length > 0) {
        const inactiveThemesResult = await supabase
          .from("themes")
          .select("id, name, active, created_at")
          .in("id", missingThemeIds);

        if (inactiveThemesResult.error) {
          throw new Error(inactiveThemesResult.error.message);
        }

        mergedThemes = sortTaxonomyRowsByName([
          ...activeThemes,
          ...(inactiveThemesResult.data ?? []),
        ]);
      }

      setQuarter(draft.quarter);
      setYear(draft.year);
      setFilters(parsedFilters);
      setContent(parsedContent);
      setPartners(mergedPartners);
      setThemes(mergedThemes);
      setReportSections(reportSectionsResult.data ?? []);
      setDraftMeta({
        createdAt: draft.created_at,
        updatedAt: draft.updated_at,
      });
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Report draft could not be loaded.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [draftId, supabase]);

  const loadEvidence = useCallback(async () => {
    setIsEvidenceLoading(true);
    setEvidenceError(null);

    try {
      const filtersError = validateReportFilters(filters);

      if (filtersError) {
        setEvidenceOptions([]);
        setEvidenceMappings([]);
        setScopeEvidenceCount(0);
        setEvidenceError(`${filtersError} Evidence scope will refresh after the date range is valid.`);
        return;
      }

      const scopeResult = await fetchReportEvidenceScopeRows({
        supabase,
        startDate: filters.startDate,
        endDate: filters.endDate,
        partnerIds: filters.partnerIds,
        themeIds: filters.themeIds,
      });
      const mappings = await fetchReportEvidenceMappingsByIds({
        supabase,
        evidenceIds: scopeResult.rows.map((row) => row.id),
      });

      setEvidenceOptions(scopeResult.rows);
      setEvidenceMappings(mappings);
      setScopeEvidenceCount(scopeResult.count);
    } catch (error) {
      setEvidenceError(
        error instanceof Error
          ? error.message
          : "Evidence options could not be loaded for this report scope.",
      );
      setEvidenceOptions([]);
      setEvidenceMappings([]);
      setScopeEvidenceCount(0);
    } finally {
      setIsEvidenceLoading(false);
    }
  }, [filters, supabase]);

  useEffect(() => {
    void loadDraft();
  }, [loadDraft]);

  useEffect(() => {
    if (isLoading || !!loadError) {
      return;
    }

    void loadEvidence();
  }, [isLoading, loadError, loadEvidence]);

  useEffect(() => {
    let isActive = true;

    async function loadMissingSelectedEvidence() {
      const missingIds = usedEvidenceIds.filter((id) => !evidenceById.has(id));

      if (missingIds.length === 0) {
        return;
      }

      try {
        const [rows, mappings] = await Promise.all([
          fetchReportEvidenceRowsByIds({
            supabase,
            evidenceIds: missingIds,
          }),
          fetchReportEvidenceMappingsByIds({
            supabase,
            evidenceIds: missingIds,
          }),
        ]);

        if (!isActive) {
          return;
        }

        setEvidenceOptions((current) =>
          dedupeEvidenceOptionRows([...current, ...rows]),
        );
        setEvidenceMappings((current) =>
          dedupeEvidenceMappings([...current, ...mappings]),
        );
      } catch (error) {
        if (!isActive) {
          return;
        }

        setEvidenceError(
          error instanceof Error
            ? error.message
            : "Selected evidence could not be loaded outside the current scope.",
        );
      }
    }

    void loadMissingSelectedEvidence();

    return () => {
      isActive = false;
    };
  }, [evidenceById, supabase, usedEvidenceIds]);

  const updateFilters = <T extends keyof ReportBuilderFilters>(
    key: T,
    value: ReportBuilderFilters[T],
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const updateEvidenceBrowser = <T extends keyof ReportEvidenceBrowserState>(
    sectionKey: SectionEvidenceKey,
    key: T,
    value: ReportEvidenceBrowserState[T],
  ) => {
    setEvidenceBrowsers((current) => ({
      ...current,
      [sectionKey]: {
        ...(current[sectionKey] ?? DEFAULT_REPORT_EVIDENCE_BROWSER_STATE),
        [key]: value,
        page: key === "page" ? (value as number) : 1,
      },
    }));
  };

  const updateContent = useCallback(
    (updater: (current: ReportBuilderContent) => ReportBuilderContent) => {
      setContent((current) => updater(current));
    },
    [],
  );

  const applyQuarterAndYear = (nextQuarter: QuarterLabel, nextYear: number) => {
    setQuarter(nextQuarter);
    setYear(nextYear);

    const range = getQuarterDateRange(nextQuarter, nextYear);
    setFilters((current) => ({
      ...current,
      startDate: range.startDate,
      endDate: range.endDate,
    }));
  };

  const updateSection1 = <
    T extends keyof ReportBuilderContent["section1"],
  >(
    key: T,
    value: ReportBuilderContent["section1"][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section1: {
        ...current.section1,
        [key]: value,
      },
    }));
  };

  const addSection2Row = () => {
    updateContent((current) => ({
      ...current,
      section2: {
        ...current.section2,
        rows: [
          ...current.section2.rows,
          {
            id: createRowId("tracking-indicator"),
            activityIndicatorLabel: "",
            result: "",
            notes: "",
            evidenceIds: [],
          },
        ],
      },
    }));
  };

  const updateSection2Row = <
    T extends keyof ReportBuilderContent["section2"]["rows"][number],
  >(
    rowId: string,
    key: T,
    value: ReportBuilderContent["section2"]["rows"][number][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section2: {
        ...current.section2,
        rows: updateArrayItem(current.section2.rows, rowId, key, value),
      },
    }));
  };

  const removeSection2Row = (rowId: string) => {
    updateContent((current) => ({
      ...current,
      section2: {
        ...current.section2,
        rows: removeArrayItem(current.section2.rows, rowId),
      },
    }));
  };

  const updateSection3Row = <
    T extends keyof ReportBuilderContent["section3"]["rows"][number],
  >(
    rowId: string,
    key: T,
    value: ReportBuilderContent["section3"]["rows"][number][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section3: {
        ...current.section3,
        rows: updateArrayItem(current.section3.rows, rowId, key, value),
      },
    }));
  };

  const addSection3Row = () => {
    updateContent((current) => ({
      ...current,
      section3: {
        ...current.section3,
        rows: [
          ...current.section3.rows,
          {
            id: createRowId("special-project"),
            projectTitle: "",
            status: "ongoing",
            reportLink: "",
            notes: "",
          },
        ],
      },
    }));
  };

  const removeSection3Row = (rowId: string) => {
    updateContent((current) => ({
      ...current,
      section3: {
        ...current.section3,
        rows: removeArrayItem(current.section3.rows, rowId),
      },
    }));
  };

  const addSection4MandateRow = () => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        completedMandates: [
          ...current.section4.completedMandates,
          {
            id: createRowId("volunteer-mandate"),
            volunteerName: "",
            quarterCompleted: "",
            finalReportSubmitted: false,
            finalReportLink: "",
          },
        ],
      },
    }));
  };

  const updateSection4MandateRow = <
    T extends keyof ReportBuilderContent["section4"]["completedMandates"][number],
  >(
    rowId: string,
    key: T,
    value: ReportBuilderContent["section4"]["completedMandates"][number][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        completedMandates: updateArrayItem(
          current.section4.completedMandates,
          rowId,
          key,
          value,
        ),
      },
    }));
  };

  const removeSection4MandateRow = (rowId: string) => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        completedMandates: removeArrayItem(
          current.section4.completedMandates,
          rowId,
        ),
      },
    }));
  };

  const addSection4NarrativeRow = () => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        volunteerNarratives: [
          ...current.section4.volunteerNarratives,
          {
            id: createRowId("volunteer-narrative"),
            volunteerName: "",
            keyAchievements: "",
            evidenceIds: [],
          },
        ],
      },
    }));
  };

  const updateSection4NarrativeRow = <
    T extends keyof ReportBuilderContent["section4"]["volunteerNarratives"][number],
  >(
    rowId: string,
    key: T,
    value: ReportBuilderContent["section4"]["volunteerNarratives"][number][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        volunteerNarratives: updateArrayItem(
          current.section4.volunteerNarratives,
          rowId,
          key,
          value,
        ),
      },
    }));
  };

  const removeSection4NarrativeRow = (rowId: string) => {
    updateContent((current) => ({
      ...current,
      section4: {
        ...current.section4,
        volunteerNarratives: removeArrayItem(
          current.section4.volunteerNarratives,
          rowId,
        ),
      },
    }));
  };

  const updateSection5CardNarrative = (themeKey: string, narrative: string) => {
    updateContent((current) => ({
      ...current,
      section5: {
        ...current.section5,
        cards: current.section5.cards.map((card) =>
          card.themeKey === themeKey ? { ...card, narrative } : card,
        ),
      },
    }));
  };

  const updateSection5CardEvidence = (themeKey: string, evidenceIds: string[]) => {
    updateContent((current) => ({
      ...current,
      section5: {
        ...current.section5,
        cards: current.section5.cards.map((card) =>
          card.themeKey === themeKey ? { ...card, evidenceIds } : card,
        ),
      },
    }));
  };

  const updatePrimaryStory = <
    T extends keyof ReportBuilderContent["section6"]["primaryStory"],
  >(
    key: T,
    value: ReportBuilderContent["section6"]["primaryStory"][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section6: {
        ...current.section6,
        primaryStory: {
          ...current.section6.primaryStory,
          [key]: value,
        },
      },
    }));
  };

  const updateSecondStory = <
    T extends keyof ReportBuilderContent["section6"]["secondStory"],
  >(
    key: T,
    value: ReportBuilderContent["section6"]["secondStory"][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section6: {
        ...current.section6,
        secondStory: {
          ...current.section6.secondStory,
          [key]: value,
        },
      },
    }));
  };

  const updateSection7 = <
    T extends keyof ReportBuilderContent["section7"],
  >(
    key: T,
    value: ReportBuilderContent["section7"][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section7: {
        ...current.section7,
        [key]: value,
      },
    }));
  };

  const addSection8Pair = () => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        pairs: [
          ...current.section8.pairs,
          {
            id: createRowId("challenge"),
            challenge: "",
            mitigation: "",
          },
        ],
      },
    }));
  };

  const updateSection8Pair = <
    T extends keyof ReportBuilderContent["section8"]["pairs"][number],
  >(
    pairId: string,
    key: T,
    value: ReportBuilderContent["section8"]["pairs"][number][T],
  ) => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        pairs: updateArrayItem(current.section8.pairs, pairId, key, value),
      },
    }));
  };

  const removeSection8Pair = (pairId: string) => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        pairs: removeArrayItem(current.section8.pairs, pairId),
      },
    }));
  };

  const updateSection8Recommendation = (index: number, value: string) => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        recommendations: updateStringListItem(
          current.section8.recommendations,
          index,
          value,
        ),
      },
    }));
  };

  const addSection8Recommendation = () => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        recommendations: [...current.section8.recommendations, ""],
      },
    }));
  };

  const removeSection8Recommendation = (index: number) => {
    updateContent((current) => ({
      ...current,
      section8: {
        ...current.section8,
        recommendations: removeStringListItem(
          current.section8.recommendations,
          index,
        ),
      },
    }));
  };

  const updateSection9ListItem = (
    listKey: "lastQuarterUpdates" | "nextQuarterPriorities",
    index: number,
    value: string,
  ) => {
    updateContent((current) => ({
      ...current,
      section9: {
        ...current.section9,
        [listKey]: updateStringListItem(current.section9[listKey], index, value),
      },
    }));
  };

  const addSection9ListItem = (
    listKey: "lastQuarterUpdates" | "nextQuarterPriorities",
  ) => {
    updateContent((current) => ({
      ...current,
      section9: {
        ...current.section9,
        [listKey]: [...current.section9[listKey], ""],
      },
    }));
  };

  const removeSection9ListItem = (
    listKey: "lastQuarterUpdates" | "nextQuarterPriorities",
    index: number,
  ) => {
    updateContent((current) => ({
      ...current,
      section9: {
        ...current.section9,
        [listKey]: removeStringListItem(current.section9[listKey], index),
      },
    }));
  };

  const handleSaveDraft = async () => {
    setSaveError(null);
    setSaveSuccess(null);
    setExportError(null);

    const filtersError = validateReportFilters(filters);

    if (filtersError) {
      setSaveError(filtersError);
      return;
    }

    const contentError = validateReportContent(content);

    if (contentError) {
      setSaveError(contentError);
      return;
    }

    setIsSaving(true);

    try {
      const payload = {
        quarter,
        year,
        filtersJson: filters as Json,
        contentJson: content as Json,
      };

      const result = await authenticatedJsonFetch<{
        ok: boolean;
        draftId: string;
        updatedAt: string;
      }>(`/api/reports/drafts/${draftId}`, {
        method: "PATCH",
        body: payload,
      });

      setDraftMeta((current) => ({
        ...current,
        updatedAt: result.updatedAt,
      }));
      setSaveSuccess("Draft saved.");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Draft save failed.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    if (!isExportUnlocked) {
      setExportError(
        "Exports are locked until all Must have submission readiness checks are ready.",
      );
      return;
    }

    const html = createReportHtmlExport({
      quarter,
      year,
      filters,
      content,
      evidenceRows: evidenceOptions.map((row) => ({
        id: row.id,
        title: row.title,
      })),
    });

    downloadHtml(`cross-quarterly-report-${year}-${quarter}.html`, html);
  };

  const handlePreview = () => {
    if (!isExportUnlocked) {
      setExportError(
        "Preview is locked until all Must have submission readiness checks are ready.",
      );
      return;
    }

    const html = createReportHtmlExport({
      quarter,
      year,
      filters,
      content,
      evidenceRows: evidenceOptions.map((row) => ({
        id: row.id,
        title: row.title,
      })),
    });

    const preview = window.open("", "_blank", "noopener,noreferrer");

    if (!preview) {
      downloadHtml(`cross-quarterly-report-${year}-${quarter}.html`, html);
      return;
    }

    preview.document.open();
    preview.document.write(html);
    preview.document.close();
  };

  const handleExportWord = () => {
    if (!isExportUnlocked) {
      setExportError(
        "Exports are locked until all Must have submission readiness checks are ready.",
      );
      return;
    }

    const html = createReportHtmlExport({
      quarter,
      year,
      filters,
      content,
      evidenceRows: evidenceOptions.map((row) => ({
        id: row.id,
        title: row.title,
      })),
    });

    downloadFile(
      `cross-quarterly-report-${year}-${quarter}.doc`,
      html,
      "application/msword;charset=utf-8",
    );
  };

  const handlePrintPdf = () => {
    if (!isExportUnlocked) {
      setExportError(
        "Print / PDF export is locked until all Must have submission readiness checks are ready.",
      );
      return;
    }

    const html = createReportHtmlExport({
      quarter,
      year,
      filters,
      content,
      evidenceRows: evidenceOptions.map((row) => ({
        id: row.id,
        title: row.title,
      })),
    });

    const preview = window.open("", "_blank", "noopener,noreferrer");

    if (!preview) {
      downloadHtml(`cross-quarterly-report-${year}-${quarter}.html`, html);
      return;
    }

    preview.document.open();
    preview.document.write(html);
    preview.document.close();
    preview.focus();

    window.setTimeout(() => {
      try {
        preview.print();
      } catch {
        // ignore print failures; the preview still opened.
      }
    }, 250);
  };

  const evidencePicker = (
    sectionKey: SectionEvidenceKey,
    inputId: string,
    value: string[],
    onChange: (nextIds: string[]) => void,
    options: EvidenceOptionRow[],
    selectionMode: "multiple" | "single" = "multiple",
  ) => {
    const browserState =
      evidenceBrowsers[sectionKey] ?? DEFAULT_REPORT_EVIDENCE_BROWSER_STATE;
    const filteredRows = filterReportEvidenceBrowserOptions(options, browserState);
    const { rows: visibleRows, page, totalPages } =
      paginateReportEvidenceBrowserOptions(filteredRows, browserState);
    const optionsById = new Map(options.map((row) => [row.id, row] as const));
    const selectedRows = value
      .map((id) => optionsById.get(id))
      .filter((row): row is EvidenceOptionRow => !!row);

    return (
      <div className="report-evidence-selector">
        <div className="report-evidence-toolbar">
          <span>
            {options.length} available in picker • {filteredRows.length} after picker
            filters
          </span>
          <span>{value.length} selected</span>
        </div>

        <div className="report-evidence-filter-grid">
          <div className="field">
            <label htmlFor={`${inputId}-search`}>Search in scope</label>
            <input
              id={`${inputId}-search`}
              onChange={(event) =>
                updateEvidenceBrowser(sectionKey, "search", event.target.value)
              }
              placeholder="Search title, partner, theme, or ID"
              type="search"
              value={browserState.search}
            />
          </div>

          <div className="field">
            <label htmlFor={`${inputId}-verified-mode`}>Picker scope</label>
            <select
              id={`${inputId}-verified-mode`}
              onChange={(event) =>
                updateEvidenceBrowser(
                  sectionKey,
                  "verified",
                  event.target.value as ReportEvidenceBrowserState["verified"],
                )
              }
              value={browserState.verified}
            >
              <option value="verified">Verified only</option>
              <option value="all">All scoped evidence</option>
            </select>
          </div>
        </div>

        {selectedRows.length > 0 ? (
          <div className="report-subsection">
            <div className="report-section-heading">
              <h4>Selected evidence</h4>
              <span>{selectedRows.length} kept visible</span>
            </div>
            <div className="report-evidence-selected-list">
              {selectedRows.map((row) => (
                <div className="report-evidence-selected-chip" key={row.id}>
                  <span>
                    {row.title} ({row.id})
                  </span>
                  <button
                    className="button-secondary"
                    onClick={() =>
                      onChange(
                        updateSelectedEvidenceIds(
                          value,
                          row.id,
                          false,
                          selectionMode,
                        ),
                      )
                    }
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {visibleRows.length === 0 ? (
          <div className="library-empty-state">
            No scoped evidence matched the current picker filters.
          </div>
        ) : (
          <div className="report-evidence-list">
            {visibleRows.map((row) => {
              const checked = value.includes(row.id);

              return (
                <label className="report-evidence-option" key={row.id}>
                  <div className="report-evidence-option-header">
                    <div className="report-evidence-option-title">
                      <span>
                        <input
                          checked={checked}
                          id={`${inputId}-${row.id}`}
                          name={selectionMode === "single" ? inputId : undefined}
                          onChange={(event) =>
                            onChange(
                              updateSelectedEvidenceIds(
                                value,
                                row.id,
                                event.target.checked,
                                selectionMode,
                              ),
                            )
                          }
                          type={selectionMode === "single" ? "radio" : "checkbox"}
                        />{" "}
                        {row.title}
                      </span>
                      <span>{row.id}</span>
                    </div>
                    <span
                      className={`status-pill ${
                        row.verified ? "status-ready" : "status-pending"
                      }`}
                    >
                      {row.verified ? "Verified" : "Unverified"}
                    </span>
                  </div>

                  <div className="report-evidence-option-meta">
                    <span>{formatDisplayDate(row.event_date)}</span>
                    <span>{row.partner_name || row.partner_id}</span>
                    <span>{row.theme_name || row.theme_id}</span>
                    <span className="library-uppercase">{row.evidence_type}</span>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div className="report-evidence-page-controls">
          <button
            className="button-secondary"
            disabled={page <= 1}
            onClick={() => updateEvidenceBrowser(sectionKey, "page", page - 1)}
            type="button"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            className="button-secondary"
            disabled={page >= totalPages}
            onClick={() => updateEvidenceBrowser(sectionKey, "page", page + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <section className="page-card">
        <span className="eyebrow">Slice 5</span>
        <h2>Loading report draft...</h2>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="page-card upload-shell">
        <span className="eyebrow">Slice 5</span>
        <h2>Could not load report draft</h2>
        <p>{loadError}</p>
        <div className="upload-action-row">
          <Link className="button-secondary upload-link-button" href="/app/reports">
            Back to report drafts
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-card report-shell">
      <span className="eyebrow">Slice 5</span>
      <h2>{REPORT_TITLE}</h2>
      <p>
        Country: <strong>{reportCountryLabel}</strong>. Complete all nine sections,
        keep evidence references attached, and save drafts incrementally while
        reviewing report scope.
      </p>

      {saveSuccess ? (
        <div className="upload-alert" role="status">
          <strong>Saved.</strong>
          <span>{saveSuccess}</span>
        </div>
      ) : null}

      {saveError ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Save failed.</strong>
          <span>{saveError}</span>
        </div>
      ) : null}

      {exportError ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Export blocked.</strong>
          <span>{exportError}</span>
        </div>
      ) : null}

      <div className="report-header-card">
        <div className="report-header-summary">
          <p>
            <strong>Report Title:</strong> {REPORT_TITLE}
          </p>
          <p>
            <strong>Country:</strong> {reportCountryLabel}
          </p>
        </div>

        <div className="report-header-grid">
          <div className="field">
            <label htmlFor="report-country">Country</label>
            <input
              id="report-country"
              onChange={(event) =>
                updateContent((current) => ({
                  ...current,
                  country: event.target.value,
                }))
              }
              placeholder={REPORT_COUNTRY}
              type="text"
              value={content.country}
            />
          </div>

          <div className="field">
            <label htmlFor="report-quarter">Quarter</label>
            <select
              id="report-quarter"
              onChange={(event) =>
                applyQuarterAndYear(event.target.value as QuarterLabel, year)
              }
              value={quarter}
            >
              {QUARTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="report-year">Reporting Year</label>
            <input
              id="report-year"
              max={2100}
              min={2000}
              onChange={(event) => {
                const value = Number(event.target.value);

                if (Number.isFinite(value) && value >= 2000 && value <= 2100) {
                  applyQuarterAndYear(quarter, Math.trunc(value));
                }
              }}
              type="number"
              value={year}
            />
          </div>

          <div className="field">
            <label htmlFor="report-start-date">Date Range Start</label>
            <input
              id="report-start-date"
              onChange={(event) => updateFilters("startDate", event.target.value)}
              type="date"
              value={filters.startDate}
            />
          </div>

          <div className="field">
            <label htmlFor="report-end-date">Date Range End</label>
            <input
              id="report-end-date"
              onChange={(event) => updateFilters("endDate", event.target.value)}
              type="date"
              value={filters.endDate}
            />
          </div>

          <div className="field">
            <label htmlFor="report-partners">Partner scope (optional)</label>
            <select
              className="report-multi-select"
              id="report-partners"
              multiple
              onChange={(event) =>
                updateFilters("partnerIds", readSelectedValues(event))
              }
              value={filters.partnerIds}
            >
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {formatTaxonomyOptionLabel(partner.name, partner.active)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="report-themes">Theme scope (optional)</label>
            <select
              className="report-multi-select"
              id="report-themes"
              multiple
              onChange={(event) => updateFilters("themeIds", readSelectedValues(event))}
              value={filters.themeIds}
            >
              {themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {formatTaxonomyOptionLabel(theme.name, theme.active)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="upload-action-row">
          <button
            className="button-primary"
            disabled={isSaving}
            onClick={() => void handleSaveDraft()}
            type="button"
          >
            {isSaving ? "Saving..." : "Save draft"}
          </button>
          <button
            className="button-secondary"
            disabled={!isExportUnlocked}
            onClick={handlePreview}
            type="button"
          >
            Preview report
          </button>
          <button
            className="button-secondary"
            disabled={!isExportUnlocked}
            onClick={handlePrintPdf}
            type="button"
          >
            Print / Save PDF
          </button>
          <button
            className="button-secondary"
            disabled={!isExportUnlocked}
            onClick={handleExportWord}
            type="button"
          >
            Export Word
          </button>
          <button
            className="button-secondary"
            disabled={!isExportUnlocked}
            onClick={handleExport}
            type="button"
          >
            Export HTML
          </button>
          <button
            className="button-secondary"
            onClick={() => setIsEvidenceVisible((current) => !current)}
            type="button"
          >
            {isEvidenceVisible ? "Hide evidence used" : "View evidence used"}
          </button>
          <Link className="button-secondary upload-link-button" href="/app/reports">
            Back to drafts
          </Link>
        </div>

        {!isExportUnlocked ? (
          <p className="helper">
            Preview and export actions unlock when all <strong>Must have</strong>{" "}
            checks in Submission readiness are marked Ready.
          </p>
        ) : null}

        <div className="report-meta-row">
          <span>Created: {formatDateTime(draftMeta.createdAt)}</span>
          <span>Updated: {formatDateTime(draftMeta.updatedAt)}</span>
          <span>
            Sections started: {sectionsStarted} / 9
          </span>
          <span>Evidence in scope: {scopeEvidenceCount}</span>
          <span>Evidence used: {usedEvidenceIds.length}</span>
          {evidenceOptions.length > scopeEvidenceCount ? (
            <span>
              Selected kept available outside current scope:{" "}
              {evidenceOptions.length - scopeEvidenceCount}
            </span>
          ) : null}
        </div>

        <div className="report-progress-row" aria-label="Draft progress meter">
          <div className="analytics-meter analytics-meter-tight">
            <div
              className="analytics-meter-fill"
              style={{ width: `${sectionsProgressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <section className="report-section-card" id="report-submission-readiness">
        <div className="report-section-heading">
          <h3>Submission readiness</h3>
          <span
            className={`status-pill ${
              submissionReadiness.isReadyToSubmit ? "status-ready" : "status-pending"
            }`}
          >
            {submissionReadiness.isReadyToSubmit ? "Ready to submit" : "Not ready yet"}
          </span>
        </div>
        <p className="helper">
          When all <strong>Must have</strong> checks are ready, use Preview or Export
          to generate the final quarterly report file for submission.
        </p>

        <div className="report-split-grid">
          <div className="report-subsection">
            <h4>Must have</h4>
            <ul className="status-list">
              {submissionReadiness.requiredChecks.map((check) => (
                <li className="status-item" key={check.key}>
                  <div>
                    {check.anchor ? (
                      <a className="library-row-link" href={check.anchor}>
                        {check.label}
                      </a>
                    ) : (
                      <span>{check.label}</span>
                    )}
                    {check.hint ? <div className="helper">{check.hint}</div> : null}
                  </div>
                  <span
                    className={`status-pill ${
                      check.ok ? "status-ready" : "status-pending"
                    }`}
                  >
                    {check.ok ? "Ready" : "Missing"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="report-subsection">
            <h4>Recommended</h4>
            <ul className="status-list">
              {submissionReadiness.recommendedChecks.map((check) => (
                <li className="status-item" key={check.key}>
                  <div>
                    {check.anchor ? (
                      <a className="library-row-link" href={check.anchor}>
                        {check.label}
                      </a>
                    ) : (
                      <span>{check.label}</span>
                    )}
                    {check.hint ? <div className="helper">{check.hint}</div> : null}
                  </div>
                  <span
                    className={`status-pill ${
                      check.ok ? "status-ready" : "status-pending"
                    }`}
                  >
                    {check.ok ? "Ready" : "Missing"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {evidenceError ? (
        <div className="upload-alert upload-alert-warning" role="status">
          <strong>Evidence scope warning.</strong>
          <span>{evidenceError}</span>
        </div>
      ) : null}

      {isEvidenceVisible ? (
        <section className="report-evidence-panel">
          <h3>Evidence used in this report</h3>
          {isEvidenceLoading ? (
            <div className="library-empty-state">Loading evidence scope...</div>
          ) : usedEvidenceIds.length === 0 ? (
            <div className="library-empty-state">
              No evidence has been attached to this report yet.
            </div>
          ) : (
            <>
              <div className="library-table-wrap">
                <table className="library-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Partner</th>
                      <th>Theme</th>
                      <th>Event Date</th>
                      <th>Type</th>
                      <th>Verified</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usedEvidenceRows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className="library-primary-cell">
                            <strong>{row.title}</strong>
                            <span>{row.id}</span>
                          </div>
                        </td>
                        <td>{row.partner_name || row.partner_id}</td>
                        <td>{row.theme_name || row.theme_id}</td>
                        <td>{formatDisplayDate(row.event_date)}</td>
                        <td className="library-uppercase">{row.evidence_type}</td>
                        <td>
                          <span
                            className={`status-pill ${
                              row.verified ? "status-ready" : "status-pending"
                            }`}
                          >
                            {row.verified ? "Verified" : "Unverified"}
                          </span>
                        </td>
                        <td>
                          <Link href={`/app/library/${row.id}`}>Open evidence</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {missingUsedEvidenceIds.length > 0 ? (
                <div className="upload-alert upload-alert-warning" role="status">
                  <strong>Some selected evidence could not be loaded.</strong>
                  <span>{missingUsedEvidenceIds.join(", ")}</span>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      <section className="report-section-card" id="report-section-1">
        <h3>1. Country Summary</h3>
        <div className="report-split-grid">
          <div className="field">
            <label htmlFor="s1-external">External Context</label>
            <textarea
              id="s1-external"
              onChange={(event) =>
                updateSection1("externalContext", event.target.value)
              }
              rows={6}
              value={content.section1.externalContext}
            />
          </div>
          <div className="field">
            <label htmlFor="s1-internal">Internal Context</label>
            <textarea
              id="s1-internal"
              onChange={(event) =>
                updateSection1("internalContext", event.target.value)
              }
              rows={6}
              value={content.section1.internalContext}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="s1-evidence">Evidence references</label>
          {evidencePicker(
            "section1EvidenceIds",
            "s1-evidence",
            content.section1.evidenceIds,
            (nextIds) => updateSection1("evidenceIds", nextIds),
            sectionEvidenceOptions.section1EvidenceIds,
          )}
        </div>
      </section>

      <section className="report-section-card" id="report-section-2">
        <div className="report-section-heading">
          <h3>2. Tracking Indicators</h3>
          <button className="button-secondary" onClick={addSection2Row} type="button">
            Add row
          </button>
        </div>
        {content.section2.rows.length === 0 ? (
          <div className="library-empty-state">No tracking indicator rows yet.</div>
        ) : (
          <div className="library-table-wrap">
            <table className="library-table">
              <thead>
                <tr>
                  <th>Activity / Indicator</th>
                  <th>Result (#)</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {content.section2.rows.map((row) => [
                  <tr key={`fields-${row.id}`}>
                    <td>
                      <input
                        className="settings-inline-input"
                        onChange={(event) =>
                          updateSection2Row(
                            row.id,
                            "activityIndicatorLabel",
                            event.target.value,
                          )
                        }
                        type="text"
                        value={row.activityIndicatorLabel}
                      />
                    </td>
                    <td>
                      <input
                        className="settings-inline-input"
                        onChange={(event) =>
                          updateSection2Row(row.id, "result", event.target.value)
                        }
                        type="text"
                        value={row.result}
                      />
                    </td>
                    <td>
                      <textarea
                        onChange={(event) =>
                          updateSection2Row(row.id, "notes", event.target.value)
                        }
                        rows={3}
                        value={row.notes}
                      />
                    </td>
                    <td>
                      <button
                        className="button-secondary settings-save-button"
                        onClick={() => removeSection2Row(row.id)}
                        type="button"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>,
                  <tr key={`evidence-${row.id}`}>
                    <td colSpan={4}>
                      <div className="report-row-evidence-panel">
                        <strong>Evidence attachments</strong>
                        {evidencePicker(
                          getSection2RowEvidenceKey(row.id),
                          `s2-row-${row.id}-evidence`,
                          row.evidenceIds,
                          (nextIds) =>
                            updateSection2Row(row.id, "evidenceIds", nextIds),
                          sectionEvidenceOptions[getSection2RowEvidenceKey(row.id)] ?? [],
                        )}
                      </div>
                    </td>
                  </tr>,
                ])}
              </tbody>
            </table>
          </div>
        )}
        {content.section2.evidenceIds.length > 0 ? (
          <div className="field">
            <label htmlFor="s2-evidence">General section evidence references</label>
            <p className="helper">
              Existing draft-level references are preserved here. New evidence
              attachments should be linked on the individual rows above.
            </p>
            {evidencePicker(
              "section2EvidenceIds",
              "s2-evidence",
              content.section2.evidenceIds,
              (nextIds) =>
                updateContent((current) => ({
                  ...current,
                  section2: { ...current.section2, evidenceIds: nextIds },
                })),
              sectionEvidenceOptions.section2EvidenceIds,
            )}
          </div>
        ) : null}
      </section>

      <section className="report-section-card" id="report-section-3">
        <div className="report-section-heading">
          <h3>3. Special Projects</h3>
          <button className="button-secondary" onClick={addSection3Row} type="button">
            Add project
          </button>
        </div>
        {content.section3.rows.length === 0 ? (
          <div className="library-empty-state">No special projects added yet.</div>
        ) : (
          <div className="report-builder-row-list">
            {content.section3.rows.map((row) => (
              <article className="report-builder-row-card" key={row.id}>
                <div className="report-split-grid">
                  <div className="field">
                    <label>Project title</label>
                    <input
                      onChange={(event) =>
                        updateSection3Row(row.id, "projectTitle", event.target.value)
                      }
                      type="text"
                      value={row.projectTitle}
                    />
                  </div>
                  <div className="field">
                    <label>Status</label>
                    <select
                      onChange={(event) =>
                        updateSection3Row(
                          row.id,
                          "status",
                          event.target.value as "ongoing" | "finished",
                        )
                      }
                      value={row.status}
                    >
                      <option value="ongoing">Ongoing</option>
                      <option value="finished">Finished</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Report link</label>
                    <input
                      onChange={(event) =>
                        updateSection3Row(row.id, "reportLink", event.target.value)
                      }
                      placeholder="https://"
                      type="url"
                      value={row.reportLink}
                    />
                  </div>
                  <div className="field">
                    <label>Notes</label>
                    <textarea
                      onChange={(event) =>
                        updateSection3Row(row.id, "notes", event.target.value)
                      }
                      rows={4}
                      value={row.notes}
                    />
                  </div>
                </div>
                <div className="report-row-actions">
                  <button
                    className="button-secondary"
                    onClick={() => removeSection3Row(row.id)}
                    type="button"
                  >
                    Remove project
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="field">
          <label htmlFor="s3-evidence">Section evidence references</label>
          {evidencePicker(
            "section3EvidenceIds",
            "s3-evidence",
            content.section3.evidenceIds,
            (nextIds) =>
              updateContent((current) => ({
                ...current,
                section3: { ...current.section3, evidenceIds: nextIds },
              })),
            sectionEvidenceOptions.section3EvidenceIds,
          )}
        </div>
      </section>

      <section className="report-section-card" id="report-section-4">
        <h3>4. Volunteers</h3>

        <div className="report-subsection">
          <div className="report-section-heading">
            <h4>Completed mandates table</h4>
            <button
              className="button-secondary"
              onClick={addSection4MandateRow}
              type="button"
            >
              Add mandate row
            </button>
          </div>
          {content.section4.completedMandates.length === 0 ? (
            <div className="library-empty-state">No mandate rows added yet.</div>
          ) : (
            <div className="library-table-wrap">
              <table className="library-table">
                <thead>
                  <tr>
                    <th>Volunteer Name</th>
                    <th>Quarter Completed</th>
                    <th>Final Report Submitted</th>
                    <th>Final Report Link</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {content.section4.completedMandates.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <input
                          className="settings-inline-input"
                          onChange={(event) =>
                            updateSection4MandateRow(
                              row.id,
                              "volunteerName",
                              event.target.value,
                            )
                          }
                          type="text"
                          value={row.volunteerName}
                        />
                      </td>
                      <td>
                        <input
                          className="settings-inline-input"
                          onChange={(event) =>
                            updateSection4MandateRow(
                              row.id,
                              "quarterCompleted",
                              event.target.value,
                            )
                          }
                          type="text"
                          value={row.quarterCompleted}
                        />
                      </td>
                      <td>
                        <label className="settings-checkbox-label">
                          <input
                            checked={row.finalReportSubmitted}
                            onChange={(event) =>
                              updateSection4MandateRow(
                                row.id,
                                "finalReportSubmitted",
                                event.target.checked,
                              )
                            }
                            type="checkbox"
                          />
                          <span>{row.finalReportSubmitted ? "Yes" : "No"}</span>
                        </label>
                      </td>
                      <td>
                        <input
                          className="settings-inline-input"
                          onChange={(event) =>
                            updateSection4MandateRow(
                              row.id,
                              "finalReportLink",
                              event.target.value,
                            )
                          }
                          placeholder="https://"
                          type="url"
                          value={row.finalReportLink}
                        />
                      </td>
                      <td>
                        <button
                          className="button-secondary settings-save-button"
                          onClick={() => removeSection4MandateRow(row.id)}
                          type="button"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="report-subsection">
          <div className="report-section-heading">
            <h4>Volunteer narrative blocks</h4>
            <button
              className="button-secondary"
              onClick={addSection4NarrativeRow}
              type="button"
            >
              Add narrative block
            </button>
          </div>
          {content.section4.volunteerNarratives.length === 0 ? (
            <div className="library-empty-state">
              No volunteer narratives added yet.
            </div>
          ) : (
            <div className="report-builder-row-list">
              {content.section4.volunteerNarratives.map((row) => {
                const evidenceKey = getSection4NarrativeEvidenceKey(row.id);

                return (
                  <article className="report-builder-row-card" key={row.id}>
                    <div className="report-split-grid">
                      <div className="field">
                        <label>Volunteer name</label>
                        <input
                          onChange={(event) =>
                            updateSection4NarrativeRow(
                              row.id,
                              "volunteerName",
                              event.target.value,
                            )
                          }
                          type="text"
                          value={row.volunteerName}
                        />
                      </div>
                      <div className="field">
                        <label>Key achievements this quarter</label>
                        <textarea
                          onChange={(event) =>
                            updateSection4NarrativeRow(
                              row.id,
                              "keyAchievements",
                              event.target.value,
                            )
                          }
                          rows={5}
                          value={row.keyAchievements}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor={`s4-${row.id}-evidence`}>
                        Evidence references
                      </label>
                      {evidencePicker(
                        evidenceKey,
                        `s4-${row.id}-evidence`,
                        row.evidenceIds,
                        (nextIds) =>
                          updateSection4NarrativeRow(row.id, "evidenceIds", nextIds),
                        sectionEvidenceOptions[evidenceKey] ?? [],
                      )}
                    </div>
                    <div className="report-row-actions">
                      <button
                        className="button-secondary"
                        onClick={() => removeSection4NarrativeRow(row.id)}
                        type="button"
                      >
                        Remove narrative
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        {content.section4.evidenceIds.length > 0 ? (
          <div className="field">
            <label htmlFor="s4-evidence">General section evidence references</label>
            <p className="helper">
              Existing draft-level references are preserved here. New volunteer
              evidence should be attached to the individual narrative blocks above.
            </p>
            {evidencePicker(
              "section4EvidenceIds",
              "s4-evidence",
              content.section4.evidenceIds,
              (nextIds) =>
                updateContent((current) => ({
                  ...current,
                  section4: { ...current.section4, evidenceIds: nextIds },
                })),
              sectionEvidenceOptions.section4EvidenceIds,
            )}
          </div>
        ) : null}
      </section>

      <section className="report-section-card" id="report-section-5">
        <h3>5. Actions linked to thematics</h3>
        <div className="report-builder-row-list">
          {content.section5.cards.map((card) => (
            <details className="report-accordion-card" key={card.themeKey} open>
              <summary>{card.title}</summary>
              <div className="field">
                <label htmlFor={`s5-${card.themeKey}`}>Narrative</label>
                <textarea
                  id={`s5-${card.themeKey}`}
                  onChange={(event) =>
                    updateSection5CardNarrative(card.themeKey, event.target.value)
                  }
                  rows={5}
                  value={card.narrative}
                />
              </div>
              <div className="field">
                <label htmlFor={`s5-${card.themeKey}-evidence`}>
                  Evidence references
                </label>
                {evidencePicker(
                  getSection5EvidenceKey(card.themeKey),
                  `s5-${card.themeKey}-evidence`,
                  card.evidenceIds,
                  (nextIds) => updateSection5CardEvidence(card.themeKey, nextIds),
                  sectionEvidenceOptions[getSection5EvidenceKey(card.themeKey)],
                )}
              </div>
            </details>
          ))}
        </div>
        {content.section5.evidenceIds.length > 0 ? (
          <div className="field">
            <label htmlFor="s5-evidence">General section evidence references</label>
            <p className="helper">
              Existing draft-level references are preserved here. New thematic
              evidence should be attached to the individual cards above.
            </p>
            {evidencePicker(
              "section5EvidenceIds",
              "s5-evidence",
              content.section5.evidenceIds,
              (nextIds) =>
                updateContent((current) => ({
                  ...current,
                  section5: { ...current.section5, evidenceIds: nextIds },
                })),
              sectionEvidenceOptions.section5EvidenceIds,
            )}
          </div>
        ) : null}
      </section>

      <section className="report-section-card" id="report-section-6">
        <h3>6. Success Story</h3>
        <div className="report-builder-row-card">
          <div className="report-split-grid">
            <div className="field">
              <label htmlFor="s6-title">Story title</label>
              <input
                id="s6-title"
                onChange={(event) =>
                  updatePrimaryStory("title", event.target.value)
                }
                type="text"
                value={content.section6.primaryStory.title}
              />
            </div>
            <div className="field">
              <label htmlFor="s6-photo">Photo evidence</label>
              {evidencePicker(
                "section6StoryPhotoEvidenceId",
                "s6-photo",
                content.section6.primaryStory.photoEvidenceId
                  ? [content.section6.primaryStory.photoEvidenceId]
                  : [],
                (nextIds) => updatePrimaryStory("photoEvidenceId", nextIds[0] ?? ""),
                sectionEvidenceOptions.section6StoryPhotoEvidenceId,
                "single",
              )}
            </div>
            <div className="field">
              <label htmlFor="s6-caption">Photo caption</label>
              <input
                id="s6-caption"
                onChange={(event) =>
                  updatePrimaryStory("photoCaption", event.target.value)
                }
                type="text"
                value={content.section6.primaryStory.photoCaption}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="s6-story">Story narrative</label>
            <textarea
              id="s6-story"
              onChange={(event) =>
                updatePrimaryStory("narrative", event.target.value)
              }
              rows={7}
              value={content.section6.primaryStory.narrative}
            />
            <p className="helper">
              Word count: {successStoryWordCount} / {SUCCESS_STORY_WORD_LIMIT}
              {successStoryWordCount > SUCCESS_STORY_WORD_LIMIT
                ? " - reduce the story before saving."
                : "."}
            </p>
          </div>
        </div>
        <div className="field">
          <label htmlFor="s6-second-toggle">
            <input
              checked={content.section6.secondStoryEnabled}
              id="s6-second-toggle"
              onChange={(event) =>
                updateContent((current) => ({
                  ...current,
                  section6: {
                    ...current.section6,
                    secondStoryEnabled: event.target.checked,
                  },
                }))
              }
              type="checkbox"
            />{" "}
            Add optional second success story
          </label>
        </div>
        {content.section6.secondStoryEnabled ? (
          <div className="report-builder-row-card">
            <div className="report-split-grid">
              <div className="field">
                <label htmlFor="s6-second-title">Second story title</label>
                <input
                  id="s6-second-title"
                  onChange={(event) =>
                    updateSecondStory("title", event.target.value)
                  }
                  type="text"
                  value={content.section6.secondStory.title}
                />
              </div>
              <div className="field">
                <label htmlFor="s6-second-photo">Second story photo evidence</label>
                {evidencePicker(
                  "section6SecondStoryPhotoEvidenceId",
                  "s6-second-photo",
                  content.section6.secondStory.photoEvidenceId
                    ? [content.section6.secondStory.photoEvidenceId]
                    : [],
                  (nextIds) => updateSecondStory("photoEvidenceId", nextIds[0] ?? ""),
                  sectionEvidenceOptions.section6SecondStoryPhotoEvidenceId,
                  "single",
                )}
              </div>
              <div className="field">
                <label htmlFor="s6-second-caption">Second story photo caption</label>
                <input
                  id="s6-second-caption"
                  onChange={(event) =>
                    updateSecondStory("photoCaption", event.target.value)
                  }
                  type="text"
                  value={content.section6.secondStory.photoCaption}
                />
              </div>
              <div className="field">
                <label htmlFor="s6-second-story">Second story narrative</label>
                <textarea
                  id="s6-second-story"
                  onChange={(event) =>
                    updateSecondStory("narrative", event.target.value)
                  }
                  rows={6}
                  value={content.section6.secondStory.narrative}
                />
                <p className="helper">
                  Word count: {secondSuccessStoryWordCount} / {SUCCESS_STORY_WORD_LIMIT}
                  {secondSuccessStoryWordCount > SUCCESS_STORY_WORD_LIMIT
                    ? " - reduce the story before saving."
                    : "."}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="report-section-card" id="report-section-7">
        <h3>7. Outcome Based Schedule update</h3>
        <div className="report-split-grid">
          <div className="field">
            <label htmlFor="s7-obs-updated">
              <input
                checked={content.section7.obsUpdated}
                id="s7-obs-updated"
                onChange={(event) =>
                  updateSection7("obsUpdated", event.target.checked)
                }
                type="checkbox"
              />{" "}
              OBS updated for this quarter
            </label>
          </div>
          <div className="field">
            <label htmlFor="s7-obs-link">Reference link (optional)</label>
            <input
              id="s7-obs-link"
              onChange={(event) => updateSection7("obsLink", event.target.value)}
              placeholder="https://"
              type="url"
              value={content.section7.obsLink}
            />
          </div>
        </div>
      </section>

      <section className="report-section-card" id="report-section-8">
        <div className="report-section-heading">
          <h3>8. Challenges and mitigations</h3>
          <button
            className="button-secondary"
            onClick={addSection8Pair}
            type="button"
          >
            Add challenge pair
          </button>
        </div>
        {content.section8.pairs.length === 0 ? (
          <div className="library-empty-state">
            No challenge and mitigation pairs added yet.
          </div>
        ) : (
          <div className="report-builder-row-list">
            {content.section8.pairs.map((pair) => (
              <article className="report-builder-row-card" key={pair.id}>
                <div className="report-split-grid">
                  <div className="field">
                    <label>Challenge</label>
                    <textarea
                      onChange={(event) =>
                        updateSection8Pair(
                          pair.id,
                          "challenge",
                          event.target.value,
                        )
                      }
                      rows={4}
                      value={pair.challenge}
                    />
                  </div>
                  <div className="field">
                    <label>Mitigation</label>
                    <textarea
                      onChange={(event) =>
                        updateSection8Pair(
                          pair.id,
                          "mitigation",
                          event.target.value,
                        )
                      }
                      rows={4}
                      value={pair.mitigation}
                    />
                  </div>
                </div>
                <div className="report-row-actions">
                  <button
                    className="button-secondary"
                    onClick={() => removeSection8Pair(pair.id)}
                    type="button"
                  >
                    Remove pair
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="report-subsection">
          <div className="report-section-heading">
            <h4>Recommendations / lessons learned</h4>
            <button
              className="button-secondary"
              onClick={addSection8Recommendation}
              type="button"
            >
              Add bullet
            </button>
          </div>
          {content.section8.recommendations.length === 0 ? (
            <div className="library-empty-state">No recommendations added yet.</div>
          ) : (
            <div className="report-builder-row-list">
              {content.section8.recommendations.map((item, index) => (
                <div className="report-bullet-row" key={`s8-bullet-${index}`}>
                  <input
                    onChange={(event) =>
                      updateSection8Recommendation(index, event.target.value)
                    }
                    type="text"
                    value={item}
                  />
                  <button
                    className="button-secondary"
                    onClick={() => removeSection8Recommendation(index)}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="field">
          <label htmlFor="s8-evidence">Evidence references</label>
          {evidencePicker(
            "section8EvidenceIds",
            "s8-evidence",
            content.section8.evidenceIds,
            (nextIds) =>
              updateContent((current) => ({
                ...current,
                section8: { ...current.section8, evidenceIds: nextIds },
              })),
            sectionEvidenceOptions.section8EvidenceIds,
          )}
        </div>
      </section>

      <section className="report-section-card" id="report-section-9">
        <h3>9. Updates and next steps</h3>
        <div className="report-split-grid">
          <div className="report-subsection">
            <div className="report-section-heading">
              <h4>Update on last quarter priorities</h4>
              <button
                className="button-secondary"
                onClick={() => addSection9ListItem("lastQuarterUpdates")}
                type="button"
              >
                Add bullet
              </button>
            </div>
            {content.section9.lastQuarterUpdates.length === 0 ? (
              <div className="library-empty-state">No updates added yet.</div>
            ) : (
              <div className="report-builder-row-list">
                {content.section9.lastQuarterUpdates.map((item, index) => (
                  <div className="report-bullet-row" key={`s9-last-${index}`}>
                    <input
                      onChange={(event) =>
                        updateSection9ListItem(
                          "lastQuarterUpdates",
                          index,
                          event.target.value,
                        )
                      }
                      type="text"
                      value={item}
                    />
                    <button
                      className="button-secondary"
                      onClick={() =>
                        removeSection9ListItem("lastQuarterUpdates", index)
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="report-subsection">
            <div className="report-section-heading">
              <h4>Next quarter priorities</h4>
              <button
                className="button-secondary"
                onClick={() => addSection9ListItem("nextQuarterPriorities")}
                type="button"
              >
                Add bullet
              </button>
            </div>
            {content.section9.nextQuarterPriorities.length === 0 ? (
              <div className="library-empty-state">No next-step bullets added yet.</div>
            ) : (
              <div className="report-builder-row-list">
                {content.section9.nextQuarterPriorities.map((item, index) => (
                  <div className="report-bullet-row" key={`s9-next-${index}`}>
                    <input
                      onChange={(event) =>
                        updateSection9ListItem(
                          "nextQuarterPriorities",
                          index,
                          event.target.value,
                        )
                      }
                      type="text"
                      value={item}
                    />
                    <button
                      className="button-secondary"
                      onClick={() =>
                        removeSection9ListItem("nextQuarterPriorities", index)
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="field">
          <label htmlFor="s9-evidence">Section evidence references</label>
          {evidencePicker(
            "section9EvidenceIds",
            "s9-evidence",
            content.section9.evidenceIds,
            (nextIds) =>
              updateContent((current) => ({
                ...current,
                section9: { ...current.section9, evidenceIds: nextIds },
              })),
            sectionEvidenceOptions.section9EvidenceIds,
          )}
        </div>
      </section>
    </section>
  );
}
