import type { DatabaseEvidenceType } from "@/lib/supabase/types";

export type ReportEvidenceBrowserOption = {
  id: string;
  title: string;
  evidence_type: DatabaseEvidenceType;
  event_date: string;
  verified: boolean;
  partner_id?: string;
  theme_id?: string;
  partner_name?: string;
  theme_name?: string;
};

export type ReportEvidenceBrowserState = {
  search: string;
  verified: "verified" | "all";
  page: number;
  pageSize: number;
};

export const DEFAULT_REPORT_EVIDENCE_BROWSER_STATE: ReportEvidenceBrowserState = {
  search: "",
  verified: "verified",
  page: 1,
  pageSize: 10,
};

function normalizeText(value: string | undefined) {
  return value?.trim().toLocaleLowerCase() ?? "";
}

function parseDateValue(value: string) {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function matchesSearch(
  row: ReportEvidenceBrowserOption,
  normalizedSearch: string,
) {
  if (!normalizedSearch) {
    return true;
  }

  return [
    row.title,
    row.id,
    row.partner_name,
    row.theme_name,
  ].some((value) => normalizeText(value).includes(normalizedSearch));
}

export function filterReportEvidenceBrowserOptions<
  T extends ReportEvidenceBrowserOption,
>(
  rows: T[],
  state: ReportEvidenceBrowserState,
) {
  const normalizedSearch = normalizeText(state.search);

  return [...rows]
    .filter((row) => (state.verified === "verified" ? row.verified : true))
    .filter((row) => matchesSearch(row, normalizedSearch))
    .sort((left, right) => {
      const verifiedDelta = Number(right.verified) - Number(left.verified);

      if (verifiedDelta !== 0) {
        return verifiedDelta;
      }

      const dateDelta =
        parseDateValue(right.event_date) - parseDateValue(left.event_date);

      if (dateDelta !== 0) {
        return dateDelta;
      }

      return left.title.localeCompare(right.title);
    });
}

export function paginateReportEvidenceBrowserOptions<
  T extends ReportEvidenceBrowserOption,
>(
  rows: T[],
  state: ReportEvidenceBrowserState,
) {
  const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
  const page = Math.min(Math.max(state.page, 1), totalPages);
  const from = (page - 1) * state.pageSize;
  const to = from + state.pageSize;

  return {
    page,
    totalPages,
    rows: rows.slice(from, to),
  };
}
