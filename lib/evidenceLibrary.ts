import { rankEvidenceSearchResults } from "@/lib/evidence-search";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { DatabaseEvidenceType, QuarterLabel } from "@/lib/supabase/types";

export type LibraryFilters = {
  q?: string;
  year?: number;
  quarter?: QuarterLabel;
  partnerId?: string;
  themeId?: string;
  locationId?: string;
  programTypeId?: string;
  reportSection?: string;
  quality?: "all" | "missingKeywords" | "missingReportMapping";
  evidenceType?: DatabaseEvidenceType;
  verified?: "all" | "verified" | "unverified";
  page?: number;
  pageSize?: number;
};

export type EvidenceLibraryRecord = {
  evidence_id: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  partner_id: string;
  partner_name: string | null;
  theme_id: string;
  theme_name: string | null;
  location_id: string | null;
  location_name: string | null;
  program_type_id: string | null;
  program_type_name: string | null;
  evidence_type: DatabaseEvidenceType;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  reporting_period_label: string;
  verified: boolean;
  verified_at: string | null;
  verification_note: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_filename: string | null;
  file_mime_type: string | null;
  file_size: number | null;
  report_section_names: string | null;
  report_sections: string[];
  created_at: string;
  updated_at: string;
};

export type LibraryFilterOption = {
  value: string;
  label: string;
};

export type EvidenceLibraryFilterOptions = {
  partners: LibraryFilterOption[];
  themes: LibraryFilterOption[];
  locations: LibraryFilterOption[];
  programTypes: LibraryFilterOption[];
  years: number[];
  reportSections: LibraryFilterOption[];
};

export type EvidenceLibrarySummary = {
  total: number;
  verified: number;
  unverified: number;
  missingKeywords: number;
  missingReportMapping: number;
};

type RawEvidenceLibraryRecord = Omit<EvidenceLibraryRecord, "report_sections"> & {
  keywords?: string | null;
};

type LibraryResult = {
  rows: EvidenceLibraryRecord[];
  count: number;
  page: number;
  pageSize: number;
  summary: EvidenceLibrarySummary;
};

const VIEW_FETCH_CAP = 5000;
const LIBRARY_VIEW_SELECT_WITH_KEYWORDS = `
  evidence_id,
  title,
  keywords,
  notes,
  partner_id,
  partner_name,
  theme_id,
  theme_name,
  location_id,
  location_name,
  program_type_id,
  program_type_name,
  evidence_type,
  event_date,
  quarter,
  year,
  reporting_period_label,
  verified,
  verified_at,
  verification_note,
  storage_bucket,
  storage_path,
  original_filename,
  file_mime_type,
  file_size,
  report_section_names,
  created_at,
  updated_at
`;
const LIBRARY_VIEW_SELECT = `
  evidence_id,
  title,
  notes,
  partner_id,
  partner_name,
  theme_id,
  theme_name,
  location_id,
  location_name,
  program_type_id,
  program_type_name,
  evidence_type,
  event_date,
  quarter,
  year,
  reporting_period_label,
  verified,
  verified_at,
  verification_note,
  storage_bucket,
  storage_path,
  original_filename,
  file_mime_type,
  file_size,
  report_section_names,
  created_at,
  updated_at
`;
const LIBRARY_OPTION_SELECT = `
  partner_id,
  partner_name,
  theme_id,
  theme_name,
  location_id,
  location_name,
  program_type_id,
  program_type_name,
  year,
  report_section_names
`;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeFilters(filters: LibraryFilters) {
  const page = Math.max(filters.page ?? 1, 1);
  const pageSize = clamp(filters.pageSize ?? 25, 10, 100);
  const from = (page - 1) * pageSize;
  const to = from + pageSize;
  const term = (filters.q ?? "").trim().toLocaleLowerCase();
  const reportSection = (filters.reportSection ?? "").trim().toLocaleLowerCase();

  return {
    page,
    pageSize,
    from,
    to,
    term,
    reportSection,
  };
}

function splitReportSections(value: string | null) {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((section) => section.trim())
    .filter((section) => section.length > 0);
}

function mapEvidenceRow(row: RawEvidenceLibraryRecord): EvidenceLibraryRecord {
  return {
    ...row,
    keywords: row.keywords ?? null,
    notes: row.notes ?? null,
    partner_name: row.partner_name ?? null,
    theme_name: row.theme_name ?? null,
    location_name: row.location_name ?? null,
    program_type_name: row.program_type_name ?? null,
    verified_at: row.verified_at ?? null,
    verification_note: row.verification_note ?? null,
    storage_bucket: row.storage_bucket ?? null,
    storage_path: row.storage_path ?? null,
    original_filename: row.original_filename ?? null,
    file_mime_type: row.file_mime_type ?? null,
    file_size: row.file_size ?? null,
    report_section_names: row.report_section_names ?? null,
    report_sections: splitReportSections(row.report_section_names ?? null),
  };
}

function addOption(
  optionMap: Map<string, LibraryFilterOption>,
  value: string | null,
  label: string | null,
) {
  if (!value || !label || optionMap.has(value)) {
    return;
  }

  optionMap.set(value, {
    value,
    label,
  });
}

function sortOptions(options: LibraryFilterOption[]) {
  return options.sort((left, right) =>
    left.label.localeCompare(right.label, undefined, { sensitivity: "base" }),
  );
}

function matchesSearch(row: EvidenceLibraryRecord, searchTerm: string) {
  if (!searchTerm) {
    return true;
  }

  return [row.title, row.keywords, row.notes, row.report_section_names].some((value) =>
    value?.toLocaleLowerCase().includes(searchTerm),
  );
}

function matchesReportSection(row: EvidenceLibraryRecord, reportSection: string) {
  if (!reportSection) {
    return true;
  }

  return row.report_sections.some(
    (section) => section.toLocaleLowerCase() === reportSection,
  );
}

function applyStructuredFilters(
  query: ReturnType<ReturnType<typeof getSupabaseBrowserClient>["from"]>["select"],
  filters: LibraryFilters,
) {
  let nextQuery = query;

  if (filters.year !== undefined) {
    nextQuery = nextQuery.eq("year", filters.year);
  }

  if (filters.quarter) {
    nextQuery = nextQuery.eq("quarter", filters.quarter);
  }

  if (filters.partnerId) {
    nextQuery = nextQuery.eq("partner_id", filters.partnerId);
  }

  if (filters.themeId) {
    nextQuery = nextQuery.eq("theme_id", filters.themeId);
  }

  if (filters.locationId) {
    nextQuery = nextQuery.eq("location_id", filters.locationId);
  }

  if (filters.programTypeId) {
    nextQuery = nextQuery.eq("program_type_id", filters.programTypeId);
  }

  if (filters.evidenceType) {
    nextQuery = nextQuery.eq("evidence_type", filters.evidenceType);
  }

  if (filters.verified === "verified") {
    nextQuery = nextQuery.eq("verified", true);
  }

  if (filters.verified === "unverified") {
    nextQuery = nextQuery.eq("verified", false);
  }

  return nextQuery;
}

function isBlank(value: string | null | undefined) {
  return !value || value.trim().length === 0;
}

function applyQualityFilter(
  rows: EvidenceLibraryRecord[],
  quality: LibraryFilters["quality"],
) {
  if (quality === "missingKeywords") {
    return rows.filter((row) => isBlank(row.keywords));
  }

  if (quality === "missingReportMapping") {
    return rows.filter((row) => isBlank(row.report_section_names));
  }

  return rows;
}

function buildSummary(rows: EvidenceLibraryRecord[]): EvidenceLibrarySummary {
  return rows.reduce(
    (summary, row) => ({
      total: summary.total + 1,
      verified: summary.verified + Number(row.verified),
      unverified: summary.unverified + Number(!row.verified),
      missingKeywords: summary.missingKeywords + Number(isBlank(row.keywords)),
      missingReportMapping:
        summary.missingReportMapping + Number(isBlank(row.report_section_names)),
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

async function fetchKeywordsFallback(evidenceIds: string[]) {
  if (evidenceIds.length === 0) {
    return new Map<string, string | null>();
  }

  const supabase = getSupabaseBrowserClient();
  const keywordsById = new Map<string, string | null>();
  const chunkSize = 250;

  for (let offset = 0; offset < evidenceIds.length; offset += chunkSize) {
    const chunk = evidenceIds.slice(offset, offset + chunkSize);
    const result = await supabase
      .from("evidence_items")
      .select("id, keywords")
      .in("id", chunk);

    if (result.error) {
      throw new Error(result.error.message);
    }

    for (const row of result.data ?? []) {
      if (!row?.id) {
        continue;
      }

      keywordsById.set(row.id, row.keywords ?? null);
    }
  }

  return keywordsById;
}

export async function fetchEvidenceLibrary(
  filters: LibraryFilters,
): Promise<LibraryResult> {
  const supabase = getSupabaseBrowserClient();
  const { page, pageSize, from, to, term, reportSection } = normalizeFilters(filters);

  const baseQuery = (select: string) =>
    applyStructuredFilters(
      supabase
        .from("vw_evidence_flat")
        .select(select)
        .order("event_date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(0, VIEW_FETCH_CAP - 1),
      filters,
    );

  let result = await baseQuery(LIBRARY_VIEW_SELECT_WITH_KEYWORDS);
  let needsKeywordFallback = false;

  if (result.error) {
    const message = result.error.message.toLowerCase();

    if (message.includes("keywords") && message.includes("does not exist")) {
      needsKeywordFallback = true;
      result = await baseQuery(LIBRARY_VIEW_SELECT);
    }
  }

  if (result.error) {
    throw new Error(result.error.message);
  }

  let rows = ((result.data ?? []) as RawEvidenceLibraryRecord[]).map(mapEvidenceRow);

  if (needsKeywordFallback) {
    const keywordsById = await fetchKeywordsFallback(
      rows.map((row) => row.evidence_id),
    );

    rows = rows.map((row) => ({
      ...row,
      keywords: keywordsById.get(row.evidence_id) ?? null,
    }));
  }

  let filteredRows = rows.filter(
    (row) => matchesSearch(row, term) && matchesReportSection(row, reportSection),
  );

  filteredRows = applyQualityFilter(filteredRows, filters.quality ?? "all");

  const sortedRows =
    term.length > 0 ? rankEvidenceSearchResults(filteredRows, term) : filteredRows;
  const summary = buildSummary(sortedRows);

  return {
    rows: sortedRows.slice(from, to),
    count: sortedRows.length,
    page,
    pageSize,
    summary,
  };
}

export async function fetchEvidenceLibraryFilterOptions(): Promise<EvidenceLibraryFilterOptions> {
  const supabase = getSupabaseBrowserClient();
  const result = await supabase
    .from("vw_evidence_flat")
    .select(LIBRARY_OPTION_SELECT)
    .order("year", { ascending: false })
    .order("event_date", { ascending: false })
    .range(0, VIEW_FETCH_CAP - 1);

  if (result.error) {
    throw new Error(result.error.message);
  }

  const partners = new Map<string, LibraryFilterOption>();
  const themes = new Map<string, LibraryFilterOption>();
  const locations = new Map<string, LibraryFilterOption>();
  const programTypes = new Map<string, LibraryFilterOption>();
  const reportSections = new Map<string, LibraryFilterOption>();
  const years = new Set<number>();

  for (const row of (result.data ?? []) as Array<{
    partner_id: string;
    partner_name: string | null;
    theme_id: string;
    theme_name: string | null;
    location_id: string | null;
    location_name: string | null;
    program_type_id: string | null;
    program_type_name: string | null;
    year: number;
    report_section_names: string | null;
  }>) {
    addOption(partners, row.partner_id, row.partner_name);
    addOption(themes, row.theme_id, row.theme_name);
    addOption(locations, row.location_id, row.location_name);
    addOption(programTypes, row.program_type_id, row.program_type_name);

    if (typeof row.year === "number") {
      years.add(row.year);
    }

    for (const section of splitReportSections(row.report_section_names)) {
      if (!reportSections.has(section)) {
        reportSections.set(section, {
          value: section,
          label: section,
        });
      }
    }
  }

  return {
    partners: sortOptions(Array.from(partners.values())),
    themes: sortOptions(Array.from(themes.values())),
    locations: sortOptions(Array.from(locations.values())),
    programTypes: sortOptions(Array.from(programTypes.values())),
    years: Array.from(years).sort((left, right) => right - left),
    reportSections: sortOptions(Array.from(reportSections.values())),
  };
}

export function hasEvidenceLibraryFile(row: EvidenceLibraryRecord) {
  return Boolean(row.storage_bucket && row.storage_path);
}

export async function createEvidenceLibraryFileUrl(row: EvidenceLibraryRecord) {
  if (!row.storage_bucket || !row.storage_path) {
    throw new Error("This evidence item has no file stored in Supabase Storage.");
  }

  const supabase = getSupabaseBrowserClient();
  const result = await supabase.storage
    .from(row.storage_bucket)
    .createSignedUrl(row.storage_path, 3600);

  if (result.error || !result.data?.signedUrl) {
    throw new Error(result.error?.message ?? "Signed URL could not be created.");
  }

  return result.data.signedUrl;
}
