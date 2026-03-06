import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  EvidenceLibraryRow,
  EvidenceType,
  QuarterLabel,
} from "@/lib/supabase/types";

export type LibraryFilters = {
  q?: string;
  year?: number;
  quarter?: QuarterLabel;
  partnerId?: string;
  themeId?: string;
  locationId?: string;
  programTypeId?: string;
  evidenceType?: EvidenceType | "note";
  verified?: "all" | "verified" | "unverified";
  page?: number;
  pageSize?: number;
};

type LibraryResult = {
  rows: EvidenceLibraryRow[];
  count: number;
  page: number;
  pageSize: number;
};

type JoinedName = {
  name: string;
};

type JoinedEvidenceLibraryRow = EvidenceLibraryRow & {
  partner?: JoinedName | JoinedName[] | null;
  theme?: JoinedName | JoinedName[] | null;
  location?: JoinedName | JoinedName[] | null;
  program_type?: JoinedName | JoinedName[] | null;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeFilters(filters: LibraryFilters) {
  const page = Math.max(filters.page ?? 1, 1);
  const pageSize = clamp(filters.pageSize ?? 25, 5, 100);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const term = (filters.q ?? "").trim();

  return { page, pageSize, from, to, term };
}

function firstJoinedName(value: JoinedName | JoinedName[] | null | undefined) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0]?.name : value.name;
}

function applyLibraryFilters<TQuery>(
  query: TQuery,
  filters: LibraryFilters,
  term: string,
) {
  let nextQuery = query as {
    eq: (column: string, value: unknown) => typeof nextQuery;
    or: (filters: string) => typeof nextQuery;
  };

  if (term) {
    nextQuery = nextQuery.or(`title.ilike.%${term}%,notes.ilike.%${term}%`);
  }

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

  return nextQuery as TQuery;
}

export async function fetchEvidenceLibrary(
  filters: LibraryFilters,
): Promise<LibraryResult> {
  const supabase = getSupabaseBrowserClient();
  const { page, pageSize, from, to, term } = normalizeFilters(filters);

  const joinSelect = `
    id,
    title,
    notes,
    evidence_type,
    event_date,
    quarter,
    year,
    verified,
    created_at,
    partner_id,
    theme_id,
    location_id,
    program_type_id,
    partner:partners(name),
    theme:themes(name),
    location:locations(name),
    program_type:program_types(name)
  `;

  const passAQuery = applyLibraryFilters(
    supabase
      .from("evidence_items")
      .select(joinSelect, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to),
    filters,
    term,
  );

  const passAResult = await passAQuery;

  if (!passAResult.error) {
    const rows = ((passAResult.data ?? []) as unknown as JoinedEvidenceLibraryRow[]).map(
      (row) => ({
        id: row.id,
        title: row.title,
        notes: row.notes,
        evidence_type: row.evidence_type,
        event_date: row.event_date,
        quarter: row.quarter,
        year: row.year,
        verified: row.verified,
        created_at: row.created_at,
        partner_id: row.partner_id,
        theme_id: row.theme_id,
        location_id: row.location_id,
        program_type_id: row.program_type_id,
        partner_name: firstJoinedName(row.partner),
        theme_name: firstJoinedName(row.theme),
        location_name: firstJoinedName(row.location) ?? null,
        program_type_name: firstJoinedName(row.program_type) ?? null,
      }),
    );

    return {
      rows,
      count: passAResult.count ?? 0,
      page,
      pageSize,
    };
  }

  const coreSelect = `
    id,
    title,
    notes,
    evidence_type,
    event_date,
    quarter,
    year,
    verified,
    created_at,
    partner_id,
    theme_id,
    location_id,
    program_type_id
  `;

  const passBQuery = applyLibraryFilters(
    supabase
      .from("evidence_items")
      .select(coreSelect, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to),
    filters,
    term,
  );

  const passBResult = await passBQuery;

  if (passBResult.error) {
    throw new Error(passBResult.error.message);
  }

  return {
    rows: (passBResult.data ?? []) as EvidenceLibraryRow[],
    count: passBResult.count ?? 0,
    page,
    pageSize,
  };
}
