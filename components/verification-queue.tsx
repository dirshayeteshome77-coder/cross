"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import { buildEvidenceSearchTextQuery } from "@/lib/evidence-search";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  DatabaseEvidenceType,
  QuarterLabel,
  TaxonomyRow,
} from "@/lib/supabase/types";

type JoinedName = {
  name: string;
};

type VerificationQueueRow = {
  id: string;
  title: string;
  notes: string | null;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  evidence_type: DatabaseEvidenceType;
  created_at: string;
  partner_id: string;
  theme_id: string;
  verification_note: string | null;
  report_section_names: string | null;
  partner_name?: string;
  theme_name?: string;
};

type JoinedVerificationQueueRow = VerificationQueueRow & {
  partner?: JoinedName | JoinedName[] | null;
  theme?: JoinedName | JoinedName[] | null;
};

type JoinedReportSection = {
  name: string;
  sort_order: number;
};

type JoinedVerificationQueueMappingRow = {
  evidence_item_id: string;
  report_section?: JoinedReportSection | JoinedReportSection[] | null;
};

type VerificationFilters = {
  q: string;
  partnerId: string;
  themeId: string;
  quarter: "" | QuarterLabel;
  year: string;
  evidenceType: "" | DatabaseEvidenceType;
  page: number;
  pageSize: number;
};

const defaultFilters: VerificationFilters = {
  q: "",
  partnerId: "",
  themeId: "",
  quarter: "",
  year: "",
  evidenceType: "",
  page: 1,
  pageSize: 25,
};

const quarterOptions: Array<{ value: QuarterLabel; label: string }> = [
  { value: "Q1", label: "Q1 (Apr-Jun)" },
  { value: "Q2", label: "Q2 (Jul-Sep)" },
  { value: "Q3", label: "Q3 (Oct-Dec)" },
  { value: "Q4", label: "Q4 (Jan-Mar)" },
];

const evidenceTypeOptions: Array<{ value: DatabaseEvidenceType; label: string }> = [
  { value: "photo", label: "Photo" },
  { value: "pdf", label: "PDF" },
  { value: "docx", label: "DOCX" },
  { value: "xlsx", label: "XLSX" },
  { value: "note", label: "Note" },
];

function isQuarterLabel(value: string | null): value is QuarterLabel {
  return value === "Q1" || value === "Q2" || value === "Q3" || value === "Q4";
}

function isEvidenceType(value: string | null): value is DatabaseEvidenceType {
  return (
    value === "photo" ||
    value === "pdf" ||
    value === "docx" ||
    value === "xlsx" ||
    value === "note"
  );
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

function firstJoinedName(value: JoinedName | JoinedName[] | null | undefined) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0]?.name : value.name;
}

function firstJoinedReportSection(
  value: JoinedReportSection | JoinedReportSection[] | null | undefined,
) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0] : value;
}

export function VerificationQueue() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [filters, setFilters] = useState<VerificationFilters>(defaultFilters);
  const [partners, setPartners] = useState<TaxonomyRow[]>([]);
  const [themes, setThemes] = useState<TaxonomyRow[]>([]);
  const [rows, setRows] = useState<VerificationQueueRow[]>([]);
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isTaxonomyLoading, setIsTaxonomyLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isVerifyingId, setIsVerifyingId] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [verificationNotes, setVerificationNotes] = useState<Record<string, string>>(
    {},
  );

  const deferredSearch = useDeferredValue(filters.q);
  const searchParams = useSearchParams();

  useEffect(() => {
    const requestedQuery = searchParams.get("q");
    const requestedPartnerId = searchParams.get("partnerId");
    const requestedThemeId = searchParams.get("themeId");
    const requestedQuarter = searchParams.get("quarter");
    const requestedYear = searchParams.get("year");
    const requestedEvidenceType = searchParams.get("evidenceType");

    setFilters((current) => {
      let changed = false;
      const next: VerificationFilters = { ...current };

      if (requestedQuery !== null && requestedQuery !== next.q) {
        next.q = requestedQuery;
        changed = true;
      }

      if (requestedPartnerId !== null && requestedPartnerId !== next.partnerId) {
        next.partnerId = requestedPartnerId;
        changed = true;
      }

      if (requestedThemeId !== null && requestedThemeId !== next.themeId) {
        next.themeId = requestedThemeId;
        changed = true;
      }

      if (isQuarterLabel(requestedQuarter) && requestedQuarter !== next.quarter) {
        next.quarter = requestedQuarter;
        changed = true;
      }

      if (requestedYear !== null) {
        const normalizedYear = requestedYear.trim();

        if (/^\d{4}$/.test(normalizedYear) && normalizedYear !== next.year) {
          next.year = normalizedYear;
          changed = true;
        }
      }

      if (
        isEvidenceType(requestedEvidenceType) &&
        requestedEvidenceType !== next.evidenceType
      ) {
        next.evidenceType = requestedEvidenceType;
        changed = true;
      }

      if (!changed) {
        return current;
      }

      return {
        ...next,
        page: 1,
      };
    });
  }, [searchParams]);

  useEffect(() => {
    let isActive = true;

    async function loadTaxonomies() {
      setIsTaxonomyLoading(true);
      setTaxonomyError(null);

      try {
        const [partnersResult, themesResult] = await Promise.all([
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
        ]);

        const queryError = partnersResult.error || themesResult.error;

        if (queryError) {
          throw new Error(queryError.message);
        }

        if (!isActive) {
          return;
        }

        setPartners(partnersResult.data ?? []);
        setThemes(themesResult.data ?? []);
      } catch (error) {
        if (!isActive) {
          return;
        }

        setTaxonomyError(
          error instanceof Error
            ? error.message
            : "Taxonomy filters could not load for verification queue.",
        );
        setPartners([]);
        setThemes([]);
      } finally {
        if (isActive) {
          setIsTaxonomyLoading(false);
        }
      }
    }

    void loadTaxonomies();

    return () => {
      isActive = false;
    };
  }, [supabase]);

  useEffect(() => {
    let isActive = true;

    async function loadQueue() {
      setIsLoading(true);
      setErrorMessage(null);

      const from = (filters.page - 1) * filters.pageSize;
      const to = from + filters.pageSize - 1;
      const searchQuery = buildEvidenceSearchTextQuery(deferredSearch);

      try {
        let query = supabase
          .from("evidence_items")
          .select(
            `
              id,
              title,
              notes,
              event_date,
              quarter,
              year,
              evidence_type,
              created_at,
              partner_id,
              theme_id,
              verification_note,
              partner:partners(name),
              theme:themes(name)
            `,
            { count: "exact" },
          )
          .eq("verified", false)
          .order("event_date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(from, to);

        if (searchQuery) {
          query = query.textSearch("search_document", searchQuery, {
            config: "simple",
            type: "websearch",
          });
        }

        if (filters.partnerId) {
          query = query.eq("partner_id", filters.partnerId);
        }

        if (filters.themeId) {
          query = query.eq("theme_id", filters.themeId);
        }

        if (filters.quarter) {
          query = query.eq("quarter", filters.quarter);
        }

        if (filters.year) {
          const numericYear = Number(filters.year);

          if (Number.isFinite(numericYear)) {
            query = query.eq("year", numericYear);
          }
        }

        if (filters.evidenceType) {
          query = query.eq("evidence_type", filters.evidenceType);
        }

        const result = await query;

        if (result.error) {
          throw new Error(result.error.message);
        }

        if (!isActive) {
          return;
        }

        const queueRows = (result.data ?? []) as unknown as JoinedVerificationQueueRow[];
        const evidenceIds = queueRows.map((row) => row.id);
        let reportSectionNamesById: Record<string, string | null> = {};

        if (evidenceIds.length > 0) {
          const mappingsResult = await supabase
            .from("evidence_item_report_sections")
            .select(
              `
                evidence_item_id,
                report_section:report_sections(name, sort_order)
              `,
            )
            .in("evidence_item_id", evidenceIds);

          if (mappingsResult.error) {
            throw new Error(mappingsResult.error.message);
          }

          const groupedMappings = new Map<string, Array<JoinedReportSection>>();

          for (const mapping of (mappingsResult.data ?? []) as JoinedVerificationQueueMappingRow[]) {
            const section = firstJoinedReportSection(mapping.report_section);

            if (!section) {
              continue;
            }

            const existingSections = groupedMappings.get(mapping.evidence_item_id) ?? [];
            existingSections.push(section);
            groupedMappings.set(mapping.evidence_item_id, existingSections);
          }

          reportSectionNamesById = Object.fromEntries(
            Array.from(groupedMappings.entries()).map(([evidenceId, sections]) => {
              const orderedNames = Array.from(
                new Map(
                  sections
                    .sort(
                      (left, right) =>
                        left.sort_order - right.sort_order ||
                        left.name.localeCompare(right.name, undefined, {
                          sensitivity: "base",
                        }),
                    )
                    .map((section) => [section.name, section.name]),
                ).values(),
              );

              return [evidenceId, orderedNames.length > 0 ? orderedNames.join(", ") : null];
            }),
          );
        }

        if (!isActive) {
          return;
        }

        const normalizedRows = queueRows.map((row) => ({
          id: row.id,
          title: row.title,
          notes: row.notes,
          event_date: row.event_date,
          quarter: row.quarter,
          year: row.year,
          evidence_type: row.evidence_type,
          created_at: row.created_at,
          partner_id: row.partner_id,
          theme_id: row.theme_id,
          verification_note: row.verification_note,
          report_section_names: reportSectionNamesById[row.id] ?? null,
          partner_name: firstJoinedName(row.partner),
          theme_name: firstJoinedName(row.theme),
        }));

        setRows(normalizedRows);
        setCount(result.count ?? 0);
        setVerificationNotes((current) => {
          const next = { ...current };

          for (const row of normalizedRows) {
            if (next[row.id] === undefined) {
              next[row.id] = row.verification_note ?? "";
            }
          }

          return next;
        });
      } catch (error) {
        if (!isActive) {
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Verification queue could not load.",
        );
        setRows([]);
        setCount(0);
      } finally {
        if (isActive) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    void loadQueue();

    return () => {
      isActive = false;
    };
  }, [
    deferredSearch,
    filters.page,
    filters.pageSize,
    filters.partnerId,
    filters.themeId,
    filters.quarter,
    filters.year,
    filters.evidenceType,
    refreshNonce,
    supabase,
  ]);

  const totalPages = Math.max(1, Math.ceil(count / filters.pageSize));

  const updateFilter = <T extends keyof VerificationFilters>(
    key: T,
    value: VerificationFilters[T],
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
      page: key === "page" ? (value as number) : 1,
    }));
  };

  const clearFilters = () => {
    setFilters(defaultFilters);
  };

  const refreshQueue = () => {
    setIsRefreshing(true);
    setRefreshNonce((current) => current + 1);
  };

  const updateVerificationNote = (evidenceId: string, value: string) => {
    setVerificationNotes((current) => ({
      ...current,
      [evidenceId]: value,
    }));
  };

  const verifyEvidence = async (evidenceId: string) => {
    setActionError(null);
    setActionMessage(null);
    setIsVerifyingId(evidenceId);

    try {
      const note = verificationNotes[evidenceId]?.trim();
      await authenticatedJsonFetch<{ ok: boolean }>(
        `/api/evidence/${evidenceId}/verify`,
        {
          method: "POST",
          body: {
            verificationNote: note || null,
          },
        },
      );

      setRows((current) => current.filter((row) => row.id !== evidenceId));
      setCount((current) => Math.max(0, current - 1));
      setActionMessage("Evidence marked as verified.");

      if (rows.length === 1 && filters.page > 1) {
        updateFilter("page", filters.page - 1);
      }
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Verification update failed unexpectedly.",
      );
    } finally {
      setIsVerifyingId(null);
    }
  };

  return (
    <section className="page-card library-shell">
      <span className="eyebrow">Slice 4</span>
      <h2>Verification Queue</h2>
      <p>
        Review unverified evidence, add an optional verification note, and mark
        items verified without leaving the queue.
      </p>

      <div className="library-filter-panel">
        <div className="library-filter-grid verification-filter-grid">
          <div className="field">
            <label htmlFor="verification-search">Search</label>
            <input
              id="verification-search"
              onChange={(event) => updateFilter("q", event.target.value)}
              placeholder="Search title, keywords, or notes"
              type="search"
              value={filters.q}
            />
          </div>

          <div className="field">
            <label htmlFor="verification-partner">Partner</label>
            <select
              disabled={isTaxonomyLoading}
              id="verification-partner"
              onChange={(event) => updateFilter("partnerId", event.target.value)}
              value={filters.partnerId}
            >
              <option value="">All</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="verification-theme">Theme</label>
            <select
              disabled={isTaxonomyLoading}
              id="verification-theme"
              onChange={(event) => updateFilter("themeId", event.target.value)}
              value={filters.themeId}
            >
              <option value="">All</option>
              {themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="verification-quarter">Quarter</label>
            <select
              id="verification-quarter"
              onChange={(event) =>
                updateFilter("quarter", event.target.value as "" | QuarterLabel)
              }
              value={filters.quarter}
            >
              <option value="">All</option>
              {quarterOptions.map((quarter) => (
                <option key={quarter.value} value={quarter.value}>
                  {quarter.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="verification-year">Year</label>
            <input
              id="verification-year"
              inputMode="numeric"
              onChange={(event) => updateFilter("year", event.target.value)}
              placeholder="2026"
              type="number"
              value={filters.year}
            />
          </div>

          <div className="field">
            <label htmlFor="verification-evidence-type">Evidence Type</label>
            <select
              id="verification-evidence-type"
              onChange={(event) =>
                updateFilter(
                  "evidenceType",
                  event.target.value as "" | DatabaseEvidenceType,
                )
              }
              value={filters.evidenceType}
            >
              <option value="">All</option>
              {evidenceTypeOptions.map((evidenceType) => (
                <option key={evidenceType.value} value={evidenceType.value}>
                  {evidenceType.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="upload-action-row">
          <button className="button-secondary" onClick={clearFilters} type="button">
            Clear filters
          </button>
          <button
            className="button-secondary"
            disabled={isRefreshing || isLoading}
            onClick={refreshQueue}
            type="button"
          >
            {isRefreshing ? "Refreshing..." : "Refresh queue"}
          </button>
        </div>

        {taxonomyError ? (
          <div className="upload-alert upload-alert-warning" role="status">
            <strong>Taxonomy filters unavailable.</strong>
            <span>{taxonomyError}</span>
          </div>
        ) : null}
      </div>

      <div className="library-summary-row">
        <span>
          Showing page {filters.page} of {totalPages}
        </span>
        <span>{count} unverified item(s)</span>
      </div>

      {actionMessage ? (
        <div className="upload-alert" role="status">
          <strong>Verification updated.</strong>
          <span>{actionMessage}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Verification failed.</strong>
          <span>{actionError}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="library-empty-state">Loading verification queue...</div>
      ) : null}

      {!isLoading && errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Queue failed to load.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {!isLoading && !errorMessage && rows.length === 0 ? (
        <div className="library-empty-state">
          No unverified evidence matched your filters.
        </div>
      ) : null}

      {!isLoading && !errorMessage && rows.length > 0 ? (
        <div className="library-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Evidence</th>
                <th>Partner / Theme</th>
                <th>Event Date</th>
                <th>Quarter</th>
                <th>Type</th>
                <th>Report Sections</th>
                <th>Verification Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="library-primary-cell">
                      <strong>{row.title}</strong>
                      {row.notes ? <span>{row.notes}</span> : null}
                    </div>
                  </td>
                  <td>
                    <div className="verification-row-meta">
                      <span>{row.partner_name || row.partner_id}</span>
                      <span>{row.theme_name || row.theme_id}</span>
                    </div>
                  </td>
                  <td>{formatDisplayDate(row.event_date)}</td>
                  <td>
                    {row.quarter} {row.year}
                  </td>
                  <td className="library-uppercase">{row.evidence_type}</td>
                  <td>{row.report_section_names ?? "Unmapped"}</td>
                  <td>
                    <input
                      className="verification-note-input"
                      onChange={(event) =>
                        updateVerificationNote(row.id, event.target.value)
                      }
                      placeholder="Optional note"
                      type="text"
                      value={verificationNotes[row.id] ?? ""}
                    />
                  </td>
                  <td>
                    <div className="verification-action-cell">
                      <button
                        className="button-primary"
                        disabled={isVerifyingId === row.id}
                        onClick={() => void verifyEvidence(row.id)}
                        type="button"
                      >
                        {isVerifyingId === row.id ? "Saving..." : "Mark verified"}
                      </button>
                      <Link
                        className="button-secondary verification-detail-link"
                        href={`/app/library/${row.id}`}
                      >
                        Open detail
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="library-pagination">
        <button
          className="button-secondary"
          disabled={filters.page <= 1 || isLoading}
          onClick={() => updateFilter("page", filters.page - 1)}
          type="button"
        >
          Previous
        </button>
        <span>
          Page {filters.page} of {totalPages}
        </span>
        <button
          className="button-secondary"
          disabled={filters.page >= totalPages || isLoading}
          onClick={() => updateFilter("page", filters.page + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </section>
  );
}
