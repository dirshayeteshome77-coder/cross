import { collectUsedEvidenceIdsFromReportContent } from "@/lib/report-evidence";
import {
  countStartedReportSections,
  parseReportContentJson,
  parseReportFiltersJson,
} from "@/lib/reports";
import type { ReportDraftRow } from "@/lib/supabase/types";

export type DashboardEvidenceRow = {
  id: string;
  title: string;
  verified: boolean;
  keywords: string | null;
  partner_id: string;
  theme_id: string;
  partner_name?: string;
  theme_name?: string;
  has_report_mapping: boolean;
};

export type DashboardCoverageRow = {
  id: string;
  label: string;
  total: number;
  verified: number;
  unverified: number;
  missingKeywords: number;
  missingReportMapping: number;
};

export type DashboardEvidenceSummary = {
  total: number;
  verified: number;
  unverified: number;
  missingKeywords: number;
  missingReportMapping: number;
  byPartner: DashboardCoverageRow[];
  byTheme: DashboardCoverageRow[];
};

export type DashboardBlockerKey =
  | "unverified"
  | "missingKeywords"
  | "missingReportMapping";

export type DashboardBlocker = {
  key: DashboardBlockerKey;
  label: string;
  count: number;
};

export type DraftReadinessSummary = {
  draftCount: number;
  latestDraftId: string | null;
  latestUpdatedAt: string | null;
  sectionsStarted: number;
  totalSections: number;
  evidenceUsed: number;
  partnerFilterCount: number;
  themeFilterCount: number;
};

const BLOCKER_LABELS: Record<DashboardBlockerKey, string> = {
  unverified: "Unverified backlog",
  missingKeywords: "Missing keywords",
  missingReportMapping: "Missing report mapping",
};

const BLOCKER_SORT_ORDER: Record<DashboardBlockerKey, number> = {
  unverified: 0,
  missingKeywords: 1,
  missingReportMapping: 2,
};

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function buildCoverageRows(
  rows: DashboardEvidenceRow[],
  key: "partner" | "theme",
): DashboardCoverageRow[] {
  const coverageById = new Map<string, DashboardCoverageRow>();

  for (const row of rows) {
    const id = key === "partner" ? row.partner_id : row.theme_id;
    const label =
      key === "partner"
        ? row.partner_name || row.partner_id
        : row.theme_name || row.theme_id;
    const existing = coverageById.get(id) ?? {
      id,
      label,
      total: 0,
      verified: 0,
      unverified: 0,
      missingKeywords: 0,
      missingReportMapping: 0,
    };

    existing.total += 1;
    existing.verified += Number(row.verified);
    existing.unverified += Number(!row.verified);
    existing.missingKeywords += Number(!hasText(row.keywords));
    existing.missingReportMapping += Number(!row.has_report_mapping);
    coverageById.set(id, existing);
  }

  return [...coverageById.values()].sort((left, right) => {
    if (right.total !== left.total) {
      return right.total - left.total;
    }

    if (right.verified !== left.verified) {
      return right.verified - left.verified;
    }

    return left.label.localeCompare(right.label);
  });
}

export function summarizeDashboardEvidence(
  rows: DashboardEvidenceRow[],
): DashboardEvidenceSummary {
  return {
    total: rows.length,
    verified: rows.filter((row) => row.verified).length,
    unverified: rows.filter((row) => !row.verified).length,
    missingKeywords: rows.filter((row) => !hasText(row.keywords)).length,
    missingReportMapping: rows.filter((row) => !row.has_report_mapping).length,
    byPartner: buildCoverageRows(rows, "partner"),
    byTheme: buildCoverageRows(rows, "theme"),
  };
}

export function buildDashboardBlockers(
  summary: Pick<
    DashboardEvidenceSummary,
    "unverified" | "missingKeywords" | "missingReportMapping"
  >,
) {
  const blockers: DashboardBlocker[] = [
    {
      key: "unverified",
      label: BLOCKER_LABELS.unverified,
      count: summary.unverified,
    },
    {
      key: "missingKeywords",
      label: BLOCKER_LABELS.missingKeywords,
      count: summary.missingKeywords,
    },
    {
      key: "missingReportMapping",
      label: BLOCKER_LABELS.missingReportMapping,
      count: summary.missingReportMapping,
    },
  ];

  return blockers.sort((left, right) => {
    if (right.count !== left.count) {
      return right.count - left.count;
    }

    return BLOCKER_SORT_ORDER[left.key] - BLOCKER_SORT_ORDER[right.key];
  });
}

export function summarizeDraftReadiness(
  drafts: ReportDraftRow[],
): DraftReadinessSummary {
  if (drafts.length === 0) {
    return {
      draftCount: 0,
      latestDraftId: null,
      latestUpdatedAt: null,
      sectionsStarted: 0,
      totalSections: 9,
      evidenceUsed: 0,
      partnerFilterCount: 0,
      themeFilterCount: 0,
    };
  }

  const [latestDraft] = [...drafts].sort((left, right) => {
    return Date.parse(right.updated_at) - Date.parse(left.updated_at);
  });
  const content = parseReportContentJson(latestDraft.content_json);
  const filters = parseReportFiltersJson(
    latestDraft.filters_json,
    latestDraft.quarter,
    latestDraft.year,
  );

  return {
    draftCount: drafts.length,
    latestDraftId: latestDraft.id,
    latestUpdatedAt: latestDraft.updated_at,
    sectionsStarted: countStartedReportSections(content),
    totalSections: 9,
    evidenceUsed: collectUsedEvidenceIdsFromReportContent(content).length,
    partnerFilterCount: filters.partnerIds.length,
    themeFilterCount: filters.themeIds.length,
  };
}
