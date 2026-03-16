import type { EvidenceLibraryRow } from "@/lib/supabase/types";

export type EvidenceQualityFilter =
  | "all"
  | "missingKeywords"
  | "missingReportMapping";

type EvidenceLibraryRowBase = Omit<
  EvidenceLibraryRow,
  "has_report_mapping" | "needs_keywords"
>;

export function hasEvidenceKeywords(keywords: string | null | undefined) {
  return Boolean(keywords?.trim());
}

export function annotateEvidenceLibraryRows(
  rows: EvidenceLibraryRowBase[],
  mappedEvidenceIds: Set<string>,
): EvidenceLibraryRow[] {
  return rows.map((row) => ({
    ...row,
    has_report_mapping: mappedEvidenceIds.has(row.id),
    needs_keywords: !hasEvidenceKeywords(row.keywords),
  }));
}

export function filterEvidenceLibraryRowsByQuality(
  rows: EvidenceLibraryRow[],
  quality: EvidenceQualityFilter,
) {
  if (quality === "missingKeywords") {
    return rows.filter((row) => row.needs_keywords);
  }

  if (quality === "missingReportMapping") {
    return rows.filter((row) => !row.has_report_mapping);
  }

  return rows;
}

export function summarizeEvidenceLibraryRows(rows: EvidenceLibraryRow[]) {
  return rows.reduce(
    (summary, row) => ({
      total: summary.total + 1,
      verified: summary.verified + Number(row.verified),
      unverified: summary.unverified + Number(!row.verified),
      missingKeywords: summary.missingKeywords + Number(row.needs_keywords),
      missingReportMapping:
        summary.missingReportMapping + Number(!row.has_report_mapping),
    }),
    {
      total: 0,
      verified: 0,
      unverified: 0,
      missingKeywords: 0,
      missingReportMapping: 0,
    },
  );
}
