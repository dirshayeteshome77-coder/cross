"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  createEvidenceLibraryFileUrl,
  fetchEvidenceLibrary,
  fetchEvidenceLibraryFilterOptions,
  hasEvidenceLibraryFile,
  type EvidenceLibraryFilterOptions,
  type EvidenceLibraryRecord,
  type EvidenceLibrarySummary,
  type LibraryFilters,
} from "@/lib/evidenceLibrary";
import type { DatabaseEvidenceType, QuarterLabel } from "@/lib/supabase/types";

type LibraryUiFilters = {
  q: string;
  partnerId: string;
  themeId: string;
  locationId: string;
  programTypeId: string;
  quarter: "" | QuarterLabel;
  year: string;
  quality: "all" | "missingKeywords" | "missingReportMapping";
  evidenceType: "" | DatabaseEvidenceType;
  verified: "all" | "verified" | "unverified";
  reportSection: string;
  page: number;
  pageSize: number;
};

type FileActionState = {
  evidenceId: string;
  mode: "open" | "download";
} | null;

const defaultFilters: LibraryUiFilters = {
  q: "",
  partnerId: "",
  themeId: "",
  locationId: "",
  programTypeId: "",
  quarter: "",
  year: "",
  quality: "all",
  evidenceType: "",
  verified: "all",
  reportSection: "",
  page: 1,
  pageSize: 25,
};

const emptyOptions: EvidenceLibraryFilterOptions = {
  partners: [],
  themes: [],
  locations: [],
  programTypes: [],
  years: [],
  reportSections: [],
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

const qualityOptions: Array<{ value: LibraryUiFilters["quality"]; label: string }> = [
  { value: "all", label: "All" },
  { value: "missingKeywords", label: "Missing keywords" },
  { value: "missingReportMapping", label: "Unmapped report sections" },
];

const emptySummary: EvidenceLibrarySummary = {
  total: 0,
  verified: 0,
  unverified: 0,
  missingKeywords: 0,
  missingReportMapping: 0,
};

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

function formatFileSize(fileSize: number | null) {
  if (fileSize === null || fileSize < 0) {
    return null;
  }

  if (fileSize < 1024) {
    return `${fileSize} B`;
  }

  if (fileSize < 1024 * 1024) {
    return `${(fileSize / 1024).toFixed(1)} KB`;
  }

  return `${(fileSize / (1024 * 1024)).toFixed(1)} MB`;
}

function truncateText(value: string | null, maxLength: number) {
  if (!value) {
    return null;
  }

  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength).trimEnd()}...`;
}

function getVerifiedBadgeClass(verified: boolean) {
  return verified ? "status-ready" : "status-pending";
}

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

export default function LibraryPage() {
  const [filters, setFilters] = useState<LibraryUiFilters>(defaultFilters);
  const [options, setOptions] = useState<EvidenceLibraryFilterOptions>(emptyOptions);
  const [rows, setRows] = useState<EvidenceLibraryRecord[]>([]);
  const [count, setCount] = useState(0);
  const [summary, setSummary] = useState<EvidenceLibrarySummary>(emptySummary);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optionWarning, setOptionWarning] = useState<string | null>(null);
  const [fileActionState, setFileActionState] = useState<FileActionState>(null);
  const [fileActionError, setFileActionError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(filters.q);
  const searchParams = useSearchParams();

  useEffect(() => {
    const requestedQuality = searchParams.get("quality");
    const requestedQuery = searchParams.get("q");
    const requestedPartnerId = searchParams.get("partnerId");
    const requestedThemeId = searchParams.get("themeId");
    const requestedLocationId = searchParams.get("locationId");
    const requestedProgramTypeId = searchParams.get("programTypeId");
    const requestedQuarter = searchParams.get("quarter");
    const requestedYear = searchParams.get("year");
    const requestedEvidenceType = searchParams.get("evidenceType");
    const requestedVerified = searchParams.get("verified");
    const requestedReportSection = searchParams.get("reportSection");

    setFilters((current) => {
      let changed = false;
      const next: LibraryUiFilters = { ...current };

      if (
        requestedQuality === "missingKeywords" ||
        requestedQuality === "missingReportMapping" ||
        requestedQuality === "all"
      ) {
        if (next.quality !== requestedQuality) {
          next.quality = requestedQuality;
          changed = true;
        }
      }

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

      if (requestedLocationId !== null && requestedLocationId !== next.locationId) {
        next.locationId = requestedLocationId;
        changed = true;
      }

      if (
        requestedProgramTypeId !== null &&
        requestedProgramTypeId !== next.programTypeId
      ) {
        next.programTypeId = requestedProgramTypeId;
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

      if (
        (requestedVerified === "all" ||
          requestedVerified === "verified" ||
          requestedVerified === "unverified") &&
        requestedVerified !== next.verified
      ) {
        next.verified = requestedVerified;
        changed = true;
      }

      if (
        requestedReportSection !== null &&
        requestedReportSection !== next.reportSection
      ) {
        next.reportSection = requestedReportSection;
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

    async function loadOptions() {
      try {
        const nextOptions = await fetchEvidenceLibraryFilterOptions();

        if (!isActive) {
          return;
        }

        setOptions(nextOptions);
        setOptionWarning(null);
      } catch (error) {
        if (!isActive) {
          return;
        }

        setOptions(emptyOptions);
        setOptionWarning(
          error instanceof Error
            ? error.message
            : "Library filters could not be loaded from vw_evidence_flat.",
        );
      }
    }

    void loadOptions();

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
      quality: filters.quality,
      evidenceType: filters.evidenceType || undefined,
      verified: filters.verified,
      reportSection: filters.reportSection || undefined,
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    [deferredSearch, filters],
  );

  useEffect(() => {
    let isActive = true;

    async function loadRows() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const result = await fetchEvidenceLibrary(requestFilters);

        if (!isActive) {
          return;
        }

        setRows(result.rows);
        setCount(result.count);
        setSummary(result.summary);
      } catch (error) {
        if (!isActive) {
          return;
        }

        setRows([]);
        setCount(0);
        setSummary(emptySummary);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Evidence Library could not load from vw_evidence_flat.",
        );
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadRows();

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
    setFilters(defaultFilters);
  };

  const handleFileAction = async (
    row: EvidenceLibraryRecord,
    mode: "open" | "download",
  ) => {
    setFileActionState({
      evidenceId: row.evidence_id,
      mode,
    });
    setFileActionError(null);

    try {
      const signedUrl = await createEvidenceLibraryFileUrl(row);

      if (mode === "open") {
        window.open(signedUrl, "_blank", "noopener,noreferrer");
        return;
      }

      const link = document.createElement("a");
      link.href = signedUrl;
      link.download =
        row.original_filename ?? `${row.title.replace(/\s+/g, "_")}.${row.evidence_type}`;
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      setFileActionError(
        error instanceof Error ? error.message : "File access failed.",
      );
    } finally {
      setFileActionState(null);
    }
  };

  return (
    <section className="page-card library-shell">
      <span className="eyebrow">Slice 3</span>
      <h2>Evidence Library</h2>
      <p>
        Search and filter evidence from <code>vw_evidence_flat</code>, then open a
        record to edit metadata, report-section mapping, and verification details.
        Results are sorted newest first by event date.
      </p>

      <div className="library-filter-panel">
        <div className="library-filter-grid">
          <div className="field">
            <label htmlFor="library-q">Search</label>
            <input
              id="library-q"
              onChange={(event) => updateFilter("q", event.target.value)}
              placeholder="Search title, keywords, notes, or report sections"
              type="search"
              value={filters.q}
            />
            <p className="helper">
              Search matches evidence title, keywords, narrative notes, and report-section names.
            </p>
          </div>

          <div className="field">
            <label htmlFor="library-partner">Partner</label>
            <select
              id="library-partner"
              onChange={(event) => updateFilter("partnerId", event.target.value)}
              value={filters.partnerId}
            >
              <option value="">All</option>
              {options.partners.map((partner) => (
                <option key={partner.value} value={partner.value}>
                  {partner.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-theme">Theme</label>
            <select
              id="library-theme"
              onChange={(event) => updateFilter("themeId", event.target.value)}
              value={filters.themeId}
            >
              <option value="">All</option>
              {options.themes.map((theme) => (
                <option key={theme.value} value={theme.value}>
                  {theme.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-location">Location</label>
            <select
              id="library-location"
              onChange={(event) => updateFilter("locationId", event.target.value)}
              value={filters.locationId}
            >
              <option value="">All</option>
              {options.locations.map((location) => (
                <option key={location.value} value={location.value}>
                  {location.label}
                </option>
              ))}
            </select>
          </div>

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
              {options.programTypes.map((programType) => (
                <option key={programType.value} value={programType.value}>
                  {programType.label}
                </option>
              ))}
            </select>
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
              {quarterOptions.map((quarter) => (
                <option key={quarter.value} value={quarter.value}>
                  {quarter.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-year">Year</label>
            <select
              id="library-year"
              onChange={(event) => updateFilter("year", event.target.value)}
              value={filters.year}
            >
              <option value="">All</option>
              {options.years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-evidence-type">Evidence Type</label>
            <select
              id="library-evidence-type"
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

          <div className="field">
            <label htmlFor="library-quality">Quality</label>
            <select
              id="library-quality"
              onChange={(event) =>
                updateFilter(
                  "quality",
                  event.target.value as LibraryUiFilters["quality"],
                )
              }
              value={filters.quality}
            >
              {qualityOptions.map((quality) => (
                <option key={quality.value} value={quality.value}>
                  {quality.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="library-report-section">Report Section</label>
            <select
              id="library-report-section"
              onChange={(event) => updateFilter("reportSection", event.target.value)}
              value={filters.reportSection}
            >
              <option value="">All</option>
              {options.reportSections.map((section) => (
                <option key={section.value} value={section.value}>
                  {section.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="upload-action-row">
          <button className="button-secondary" onClick={clearFilters} type="button">
            Clear filters
          </button>
        </div>

        {optionWarning ? (
          <div className="upload-alert upload-alert-warning" role="status">
            <strong>Filter options are limited.</strong>
            <span>{optionWarning}</span>
          </div>
        ) : null}

        {fileActionError ? (
          <div className="upload-alert upload-alert-error" role="alert">
            <strong>File action failed.</strong>
            <span>{fileActionError}</span>
          </div>
        ) : null}
      </div>

      <div className="library-summary-row">
        <span>{count} result(s)</span>
        <span>
          {summary.verified} verified • {summary.missingKeywords} missing keywords •{" "}
          {summary.missingReportMapping} unmapped
        </span>
        <span>
          Page {filters.page} of {totalPages}
        </span>
      </div>

      {isLoading ? <div className="library-empty-state">Loading evidence library...</div> : null}

      {!isLoading && errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Evidence Library failed to load.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {!isLoading && !errorMessage && rows.length === 0 ? (
        <div className="library-empty-state">
          No evidence matched the current search and filters.
        </div>
      ) : null}

      {!isLoading && !errorMessage && rows.length > 0 ? (
        <div className="library-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Evidence</th>
                <th>Metadata</th>
                <th>Report Sections</th>
                <th>Status</th>
                <th>File</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const fileSize = formatFileSize(row.file_size);
                const hasFile = hasEvidenceLibraryFile(row);
                const isFileActionBusy = fileActionState?.evidenceId === row.evidence_id;
                const keywordsPreview = truncateText(row.keywords, 180);

                return (
                  <tr key={row.evidence_id}>
                    <td>
                      <div className="library-primary-cell">
                        <strong>{row.title}</strong>
                        {truncateText(row.notes, 220) ? (
                          <span>{truncateText(row.notes, 220)}</span>
                        ) : (
                          <span>No notes provided.</span>
                        )}
                        {keywordsPreview ? (
                          <span>Keywords: {keywordsPreview}</span>
                        ) : (
                          <span>Keywords: (missing)</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="library-primary-cell">
                        <span>
                          Partner: {row.partner_name ?? "Unknown partner"}
                        </span>
                        <span>Theme: {row.theme_name ?? "Unknown theme"}</span>
                        {row.location_name ? <span>Location: {row.location_name}</span> : null}
                        {row.program_type_name ? (
                          <span>Program type: {row.program_type_name}</span>
                        ) : null}
                        <span>Event date: {formatDisplayDate(row.event_date)}</span>
                        <span>{row.reporting_period_label}</span>
                        <span className="library-uppercase">{row.evidence_type}</span>
                      </div>
                    </td>
                    <td>
                      {row.report_section_names ? (
                        <div className="library-primary-cell">
                          <span>{row.report_section_names}</span>
                        </div>
                      ) : (
                        <span>Unmapped</span>
                      )}
                    </td>
                    <td>
                      <div className="library-primary-cell">
                        <div className="library-flag-row">
                          <span
                            className={`status-pill ${getVerifiedBadgeClass(row.verified)}`}
                          >
                            {row.verified ? "Verified" : "Unverified"}
                          </span>
                        </div>
                        {row.verified_at ? (
                          <span>Verified at: {formatDisplayDate(row.verified_at)}</span>
                        ) : null}
                        {truncateText(row.verification_note, 160) ? (
                          <span>
                            Verification note: {truncateText(row.verification_note, 160)}
                          </span>
                        ) : null}
                        <span>Added: {formatDisplayDate(row.created_at)}</span>
                      </div>
                    </td>
                    <td>
                      {hasFile ? (
                        <div className="library-primary-cell">
                          <div className="library-preset-row">
                            <button
                              className="button-secondary library-row-action"
                              disabled={isFileActionBusy}
                              onClick={() => void handleFileAction(row, "open")}
                              type="button"
                            >
                              {fileActionState?.evidenceId === row.evidence_id &&
                              fileActionState.mode === "open"
                                ? "Opening..."
                                : "Open"}
                            </button>
                            <button
                              className="button-secondary library-row-action"
                              disabled={isFileActionBusy}
                              onClick={() => void handleFileAction(row, "download")}
                              type="button"
                            >
                              {fileActionState?.evidenceId === row.evidence_id &&
                              fileActionState.mode === "download"
                                ? "Preparing..."
                                : "Download"}
                            </button>
                          </div>
                          {row.original_filename ? (
                            <span>{row.original_filename}</span>
                          ) : null}
                          {row.file_mime_type || fileSize ? (
                            <span>
                              {[row.file_mime_type, fileSize].filter(Boolean).join(" • ")}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span>No file</span>
                      )}
                    </td>
                    <td>
                      <div className="library-primary-cell">
                        <Link
                          className="button-secondary library-row-action"
                          href={`/app/library/${row.evidence_id}`}
                        >
                          Open detail
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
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
