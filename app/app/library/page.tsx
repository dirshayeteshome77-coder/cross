"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { fetchEvidenceLibrary, type LibraryFilters } from "@/lib/evidenceLibrary";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  EvidenceLibraryRow,
  EvidenceType,
  LocationRow,
  ProgramTypeRow,
  QuarterLabel,
  TaxonomyRow,
} from "@/lib/supabase/types";

type LibraryUiFilters = {
  q: string;
  year: string;
  quarter: "" | QuarterLabel;
  partnerId: string;
  themeId: string;
  locationId: string;
  programTypeId: string;
  evidenceType: "" | EvidenceType | "note";
  verified: "all" | "verified" | "unverified";
  page: number;
  pageSize: number;
};

type TaxonomyOptionsState = {
  partners: TaxonomyRow[];
  themes: TaxonomyRow[];
  locations: LocationRow[];
  programTypes: ProgramTypeRow[];
  available: {
    partners: boolean;
    themes: boolean;
    locations: boolean;
    programTypes: boolean;
  };
};

const defaultFilters: LibraryUiFilters = {
  q: "",
  year: "",
  quarter: "",
  partnerId: "",
  themeId: "",
  locationId: "",
  programTypeId: "",
  evidenceType: "",
  verified: "all",
  page: 1,
  pageSize: 25,
};

async function fetchTaxonomyOptions<T extends TaxonomyRow | LocationRow | ProgramTypeRow>(
  table: "partners" | "themes" | "locations" | "program_types",
) {
  const supabase = getSupabaseBrowserClient();
  const result = await supabase
    .from(table)
    .select("*")
    .eq("active", true)
    .order("name");

  if (result.error) {
    return {
      rows: [] as T[],
      available: false,
    };
  }

  return {
    rows: (result.data ?? []) as T[],
    available: true,
  };
}

function formatDisplayDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function getVerifiedBadgeClass(verified: boolean) {
  return verified ? "status-ready" : "status-pending";
}

export default function LibraryPage() {
  const [filters, setFilters] = useState<LibraryUiFilters>(defaultFilters);
  const [libraryRows, setLibraryRows] = useState<EvidenceLibraryRow[]>([]);
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [taxonomyState, setTaxonomyState] = useState<TaxonomyOptionsState>({
    partners: [],
    themes: [],
    locations: [],
    programTypes: [],
    available: {
      partners: true,
      themes: true,
      locations: true,
      programTypes: true,
    },
  });
  const deferredSearch = useDeferredValue(filters.q);

  useEffect(() => {
    let isActive = true;

    async function loadTaxonomies() {
      try {
        const [partners, themes, locations, programTypes] = await Promise.all([
          fetchTaxonomyOptions<TaxonomyRow>("partners"),
          fetchTaxonomyOptions<TaxonomyRow>("themes"),
          fetchTaxonomyOptions<LocationRow>("locations"),
          fetchTaxonomyOptions<ProgramTypeRow>("program_types"),
        ]);

        if (!isActive) {
          return;
        }

        setTaxonomyState({
          partners: partners.rows,
          themes: themes.rows,
          locations: locations.rows,
          programTypes: programTypes.rows,
          available: {
            partners: partners.available,
            themes: themes.available,
            locations: locations.available,
            programTypes: programTypes.available,
          },
        });

        const missingTables = [
          !partners.available ? "partners" : null,
          !themes.available ? "themes" : null,
          !locations.available ? "locations" : null,
          !programTypes.available ? "program_types" : null,
        ].filter(Boolean);

        setTaxonomyError(
          missingTables.length > 0
            ? `Some taxonomy filters are unavailable and were skipped: ${missingTables.join(", ")}.`
            : null,
        );
      } catch (error) {
        if (!isActive) {
          return;
        }

        setTaxonomyError(
          error instanceof Error
            ? error.message
            : "Taxonomy filters could not be loaded.",
        );
      }
    }

    void loadTaxonomies();

    return () => {
      isActive = false;
    };
  }, []);

  const requestFilters = useMemo<LibraryFilters>(
    () => ({
      q: deferredSearch,
      year: filters.year ? Number(filters.year) : undefined,
      quarter: filters.quarter || undefined,
      partnerId: filters.partnerId || undefined,
      themeId: filters.themeId || undefined,
      locationId: filters.locationId || undefined,
      programTypeId: filters.programTypeId || undefined,
      evidenceType: filters.evidenceType || undefined,
      verified: filters.verified,
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    [deferredSearch, filters],
  );

  useEffect(() => {
    let isActive = true;

    async function loadLibrary() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await fetchEvidenceLibrary(requestFilters);

        if (!isActive) {
          return;
        }

        setLibraryRows(result.rows);
        setCount(result.count);
      } catch (error) {
        if (!isActive) {
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Evidence Library could not load.",
        );
        setLibraryRows([]);
        setCount(0);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadLibrary();

    return () => {
      isActive = false;
    };
  }, [requestFilters]);

  const totalPages = Math.max(1, Math.ceil(count / filters.pageSize));

  const updateFilter = <T extends keyof LibraryUiFilters>(
    key: T,
    value: LibraryUiFilters[T],
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
      page: key === "page" ? (value as number) : 1,
    }));
  };

  const clearFilters = () => {
    setFilters({ ...defaultFilters });
  };

  return (
    <section className="page-card library-shell">
      <span className="eyebrow">Slice 3</span>
      <h2>Evidence Library</h2>
      <p>
        Browse uploaded evidence in a read-only list with search, filters,
        newest-first ordering, and pagination aligned to the CROSS library spec.
      </p>

      <div className="library-filter-panel">
        <div className="library-filter-grid">
          <div className="field">
            <label htmlFor="library-q">Search</label>
            <input
              id="library-q"
              onChange={(event) => updateFilter("q", event.target.value)}
              placeholder="Search title or notes"
              type="search"
              value={filters.q}
            />
          </div>

          <div className="field">
            <label htmlFor="library-year">Year</label>
            <input
              id="library-year"
              inputMode="numeric"
              onChange={(event) => updateFilter("year", event.target.value)}
              placeholder="2026"
              type="number"
              value={filters.year}
            />
          </div>

          <div className="field">
            <label htmlFor="library-quarter">Quarter</label>
            <select
              id="library-quarter"
              onChange={(event) =>
                updateFilter("quarter", event.target.value as "" | QuarterLabel)
              }
              value={filters.quarter}
            >
              <option value="">All</option>
              <option value="Q1">Q1 (Apr-Jun)</option>
              <option value="Q2">Q2 (Jul-Sep)</option>
              <option value="Q3">Q3 (Oct-Dec)</option>
              <option value="Q4">Q4 (Jan-Mar)</option>
            </select>
          </div>

          {taxonomyState.available.partners ? (
            <div className="field">
              <label htmlFor="library-partner">Partner</label>
              <select
                id="library-partner"
                onChange={(event) => updateFilter("partnerId", event.target.value)}
                value={filters.partnerId}
              >
                <option value="">All</option>
                {taxonomyState.partners.map((partner) => (
                  <option key={partner.id} value={partner.id}>
                    {partner.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {taxonomyState.available.themes ? (
            <div className="field">
              <label htmlFor="library-theme">Theme</label>
              <select
                id="library-theme"
                onChange={(event) => updateFilter("themeId", event.target.value)}
                value={filters.themeId}
              >
                <option value="">All</option>
                {taxonomyState.themes.map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {taxonomyState.available.locations ? (
            <div className="field">
              <label htmlFor="library-location">Location</label>
              <select
                id="library-location"
                onChange={(event) =>
                  updateFilter("locationId", event.target.value)
                }
                value={filters.locationId}
              >
                <option value="">All</option>
                {taxonomyState.locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {taxonomyState.available.programTypes ? (
            <div className="field">
              <label htmlFor="library-program-type">Program Type</label>
              <select
                id="library-program-type"
                onChange={(event) =>
                  updateFilter("programTypeId", event.target.value)
                }
                value={filters.programTypeId}
              >
                <option value="">All</option>
                {taxonomyState.programTypes.map((programType) => (
                  <option key={programType.id} value={programType.id}>
                    {programType.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="library-evidence-type">Evidence Type</label>
            <select
              id="library-evidence-type"
              onChange={(event) =>
                updateFilter(
                  "evidenceType",
                  event.target.value as "" | EvidenceType | "note",
                )
              }
              value={filters.evidenceType}
            >
              <option value="">All</option>
              <option value="photo">Photo</option>
              <option value="pdf">PDF</option>
              <option value="docx">DOCX</option>
              <option value="xlsx">XLSX</option>
              <option value="note">Note</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-verified">Verified</label>
            <select
              id="library-verified"
              onChange={(event) =>
                updateFilter(
                  "verified",
                  event.target.value as "all" | "verified" | "unverified",
                )
              }
              value={filters.verified}
            >
              <option value="all">All</option>
              <option value="verified">Verified</option>
              <option value="unverified">Unverified</option>
            </select>
          </div>
        </div>

        <div className="upload-action-row">
          <button className="button-secondary" onClick={clearFilters} type="button">
            Clear filters
          </button>
        </div>

        {taxonomyError ? (
          <div className="upload-alert upload-alert-warning" role="status">
            <strong>Taxonomy filters partially unavailable.</strong>
            <span>{taxonomyError}</span>
          </div>
        ) : null}
      </div>

      <div className="library-summary-row">
        <span>
          Showing page {filters.page} of {totalPages}
        </span>
        <span>{count} total item(s)</span>
      </div>

      {isLoading ? (
        <div className="library-empty-state">Loading evidence library...</div>
      ) : null}

      {!isLoading && errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Evidence Library failed to load.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {!isLoading && !errorMessage && libraryRows.length === 0 ? (
        <div className="library-empty-state">No evidence matched your filters.</div>
      ) : null}

      {!isLoading && !errorMessage && libraryRows.length > 0 ? (
        <div className="library-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Partner</th>
                <th>Theme</th>
                <th>Event Date</th>
                <th>Quarter</th>
                <th>Type</th>
                <th>Verified</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {libraryRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="library-primary-cell">
                      <strong>{row.title}</strong>
                      {row.notes ? <span>{row.notes}</span> : null}
                    </div>
                  </td>
                  <td>{row.partner_name || row.partner_id}</td>
                  <td>{row.theme_name || row.theme_id}</td>
                  <td>{formatDisplayDate(row.event_date)}</td>
                  <td>
                    {row.quarter} {row.year}
                  </td>
                  <td className="library-uppercase">{row.evidence_type}</td>
                  <td>
                    <span
                      className={`status-pill ${getVerifiedBadgeClass(row.verified)}`}
                    >
                      {row.verified ? "Verified" : "Unverified"}
                    </span>
                  </td>
                  <td>{formatDisplayDate(row.created_at)}</td>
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
