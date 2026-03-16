"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getCurrentReportingQuarterAndYear,
  getQuarterDateRange,
  QUARTER_OPTIONS,
} from "@/lib/reports";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { QuarterLabel } from "@/lib/supabase/types";

type VerificationSummaryRow = {
  year: number;
  quarter: QuarterLabel;
  partner_id: string;
  partner_name: string | null;
  theme_id: string;
  theme_name: string | null;
  total_evidence_items: number;
  verified_evidence_items: number;
  unverified_evidence_items: number;
  verification_rate: number;
};

type EvidenceFlatCoverageRow = {
  evidence_id: string;
  evidence_type: string | null;
  report_section_names: string | null;
};

type RecentEvidenceRow = {
  evidence_id: string;
  title: string | null;
  partner_name: string | null;
  theme_name: string | null;
  evidence_type: string | null;
  verified: boolean;
  event_date: string | null;
  created_at: string;
  report_section_names: string | null;
};

type ReportSectionSlim = {
  id: string;
  name: string;
  sort_order: number;
};

type AnalyticsCounts = {
  totalEvidence: number;
  verifiedEvidence: number;
  unverifiedEvidence: number;
  missingKeywords: number;
  mappedEvidence: number;
  unmappedEvidence: number;
};

type AnalyticsLoadState = {
  counts: AnalyticsCounts;
  verificationRows: VerificationSummaryRow[];
  coverageRows: EvidenceFlatCoverageRow[];
  reportSections: ReportSectionSlim[];
  recentEvidence: RecentEvidenceRow[];
  lastRefreshedAt: string | null;
};

const EMPTY_COUNTS: AnalyticsCounts = {
  totalEvidence: 0,
  verifiedEvidence: 0,
  unverifiedEvidence: 0,
  missingKeywords: 0,
  mappedEvidence: 0,
  unmappedEvidence: 0,
};

const EMPTY_STATE: AnalyticsLoadState = {
  counts: EMPTY_COUNTS,
  verificationRows: [],
  coverageRows: [],
  reportSections: [],
  recentEvidence: [],
  lastRefreshedAt: null,
};

const COVERAGE_FETCH_CAP = 5000;

function formatDateTime(value: string | null) {
  if (!value) {
    return "Never";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString();
}

function formatPercent(value: number) {
  if (!Number.isFinite(value)) {
    return "0%";
  }

  return `${Math.round(value * 100)}%`;
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(100, Math.max(0, value));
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

function computeHealthScore(input: {
  total: number;
  verified: number;
  mapped: number;
  missingKeywords: number;
}) {
  if (input.total <= 0) {
    return 0;
  }

  const verificationRate = input.verified / input.total;
  const mappingRate = input.mapped / input.total;
  const keywordRate = (input.total - input.missingKeywords) / input.total;

  const score = Math.round(
    100 * (verificationRate * 0.4 + mappingRate * 0.4 + keywordRate * 0.2),
  );

  return clampPercent(score);
}

function healthLabel(score: number) {
  if (score >= 85) {
    return "Excellent";
  }

  if (score >= 70) {
    return "Good";
  }

  if (score >= 50) {
    return "Needs work";
  }

  return "At risk";
}

function buildQualityLink(
  kind: "missingKeywords" | "missingReportMapping",
  cycle: { quarter: QuarterLabel; year: number },
) {
  const params = new URLSearchParams({
    quality: kind,
    quarter: cycle.quarter,
    year: String(cycle.year),
  });

  return `/app/library?${params.toString()}`;
}

function sumNumbers(values: number[]) {
  return values.reduce((acc, value) => acc + value, 0);
}

type PartnerThemeAggregateRow = {
  id: string;
  label: string;
  total: number;
  verified: number;
  unverified: number;
  verificationRate: number;
};

function aggregateBy(
  rows: VerificationSummaryRow[],
  key: "partner" | "theme",
): PartnerThemeAggregateRow[] {
  const map = new Map<
    string,
    Omit<PartnerThemeAggregateRow, "verificationRate">
  >();

  for (const row of rows) {
    const id = key === "partner" ? row.partner_id : row.theme_id;
    const label =
      key === "partner" ? row.partner_name || row.partner_id : row.theme_name || row.theme_id;
    const existing = map.get(id) ?? {
      id,
      label,
      total: 0,
      verified: 0,
      unverified: 0,
    };

    existing.total += row.total_evidence_items;
    existing.verified += row.verified_evidence_items;
    existing.unverified += row.unverified_evidence_items;
    map.set(id, existing);
  }

  return [...map.values()]
    .map((row) => ({
      ...row,
      verificationRate: row.total > 0 ? row.verified / row.total : 0,
    }))
    .sort((left, right) => {
      if (right.unverified !== left.unverified) {
        return right.unverified - left.unverified;
      }

      if (right.total !== left.total) {
        return right.total - left.total;
      }

      return left.label.localeCompare(right.label);
    });
}

type EvidenceTypeSummaryRow = {
  evidenceType: string;
  total: number;
};

function summarizeEvidenceTypes(rows: EvidenceFlatCoverageRow[]) {
  const map = new Map<string, number>();

  for (const row of rows) {
    const key = row.evidence_type || "unknown";
    map.set(key, (map.get(key) ?? 0) + 1);
  }

  return [...map.entries()]
    .map(([evidenceType, total]) => ({ evidenceType, total }))
    .sort((left, right) => right.total - left.total);
}

function summarizeReportSectionCoverage(rows: EvidenceFlatCoverageRow[]) {
  const map = new Map<string, number>();

  for (const row of rows) {
    const sections = splitReportSections(row.report_section_names);

    for (const section of sections) {
      map.set(section, (map.get(section) ?? 0) + 1);
    }
  }

  return [...map.entries()]
    .map(([section, count]) => ({ section, count }))
    .sort((left, right) => right.count - left.count);
}

export function AnalyticsDashboard() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const currentCycle = useMemo(() => getCurrentReportingQuarterAndYear(), []);
  const loadVersionRef = useRef(0);
  const [quarter, setQuarter] = useState<QuarterLabel>(currentCycle.quarter);
  const [year, setYear] = useState<number>(currentCycle.year);
  const [state, setState] = useState<AnalyticsLoadState>(EMPTY_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const loadVersion = loadVersionRef.current + 1;
    loadVersionRef.current = loadVersion;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [
        totalEvidenceResult,
        verifiedEvidenceResult,
        missingKeywordsResult,
        mappedEvidenceResult,
        unmappedEvidenceResult,
        verificationSummaryResult,
        reportSectionsResult,
        coverageResult,
        recentEvidenceResult,
      ] = await Promise.all([
        supabase
          .from("evidence_items")
          .select("id", { count: "exact", head: true })
          .eq("quarter", quarter)
          .eq("year", year),
        supabase
          .from("evidence_items")
          .select("id", { count: "exact", head: true })
          .eq("quarter", quarter)
          .eq("year", year)
          .eq("verified", true),
        supabase
          .from("evidence_items")
          .select("id", { count: "exact", head: true })
          .eq("quarter", quarter)
          .eq("year", year)
          .is("keywords", null),
        supabase
          .from("vw_evidence_flat")
          .select("evidence_id", { count: "exact", head: true })
          .eq("quarter", quarter)
          .eq("year", year)
          .not("report_section_names", "is", null),
        supabase
          .from("vw_evidence_flat")
          .select("evidence_id", { count: "exact", head: true })
          .eq("quarter", quarter)
          .eq("year", year)
          .is("report_section_names", null),
        supabase
          .from("vw_verification_summary")
          .select(
            "year, quarter, partner_id, partner_name, theme_id, theme_name, total_evidence_items, verified_evidence_items, unverified_evidence_items, verification_rate",
          )
          .eq("quarter", quarter)
          .eq("year", year),
        supabase
          .from("report_sections")
          .select("id, name, sort_order")
          .eq("active", true)
          .order("sort_order")
          .order("name"),
        supabase
          .from("vw_evidence_flat")
          .select("evidence_id, evidence_type, report_section_names")
          .eq("quarter", quarter)
          .eq("year", year)
          .range(0, COVERAGE_FETCH_CAP - 1),
        supabase
          .from("vw_evidence_flat")
          .select(
            "evidence_id, title, partner_name, theme_name, evidence_type, verified, event_date, created_at, report_section_names",
          )
          .eq("quarter", quarter)
          .eq("year", year)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const errors =
        totalEvidenceResult.error ||
        verifiedEvidenceResult.error ||
        missingKeywordsResult.error ||
        mappedEvidenceResult.error ||
        unmappedEvidenceResult.error ||
        verificationSummaryResult.error ||
        reportSectionsResult.error ||
        coverageResult.error ||
        recentEvidenceResult.error;

      if (errors) {
        throw new Error(errors.message);
      }

      if (loadVersionRef.current !== loadVersion) {
        return;
      }

      const totalEvidence = totalEvidenceResult.count ?? 0;
      const verifiedEvidence = verifiedEvidenceResult.count ?? 0;
      const missingKeywords = missingKeywordsResult.count ?? 0;
      const mappedEvidence = mappedEvidenceResult.count ?? 0;
      const unmappedEvidence = unmappedEvidenceResult.count ?? 0;

      setState({
        counts: {
          totalEvidence,
          verifiedEvidence,
          unverifiedEvidence: Math.max(0, totalEvidence - verifiedEvidence),
          missingKeywords,
          mappedEvidence,
          unmappedEvidence,
        },
        verificationRows:
          (verificationSummaryResult.data ?? []) as unknown as VerificationSummaryRow[],
        coverageRows:
          (coverageResult.data ?? []) as unknown as EvidenceFlatCoverageRow[],
        reportSections:
          (reportSectionsResult.data ?? []) as unknown as ReportSectionSlim[],
        recentEvidence:
          (recentEvidenceResult.data ?? []) as unknown as RecentEvidenceRow[],
        lastRefreshedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (loadVersionRef.current !== loadVersion) {
        return;
      }

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Analytics dashboard could not be loaded.",
      );
      setState(EMPTY_STATE);
    } finally {
      if (loadVersionRef.current === loadVersion) {
        setIsLoading(false);
      }
    }
  }, [quarter, supabase, year]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const dateRange = useMemo(() => getQuarterDateRange(quarter, year), [quarter, year]);

  const healthScore = useMemo(() => {
    return computeHealthScore({
      total: state.counts.totalEvidence,
      verified: state.counts.verifiedEvidence,
      mapped: state.counts.mappedEvidence,
      missingKeywords: state.counts.missingKeywords,
    });
  }, [state.counts]);

  const verificationRate = useMemo(() => {
    return state.counts.totalEvidence > 0
      ? state.counts.verifiedEvidence / state.counts.totalEvidence
      : 0;
  }, [state.counts]);

  const mappingRate = useMemo(() => {
    return state.counts.totalEvidence > 0
      ? state.counts.mappedEvidence / state.counts.totalEvidence
      : 0;
  }, [state.counts]);

  const keywordRate = useMemo(() => {
    return state.counts.totalEvidence > 0
      ? (state.counts.totalEvidence - state.counts.missingKeywords) /
          state.counts.totalEvidence
      : 0;
  }, [state.counts]);

  const partnerSummary = useMemo(
    () => aggregateBy(state.verificationRows, "partner").slice(0, 12),
    [state.verificationRows],
  );

  const themeSummary = useMemo(
    () => aggregateBy(state.verificationRows, "theme").slice(0, 12),
    [state.verificationRows],
  );

  const evidenceTypeSummary = useMemo<EvidenceTypeSummaryRow[]>(() => {
    return summarizeEvidenceTypes(state.coverageRows);
  }, [state.coverageRows]);

  const sectionCoverage = useMemo(() => {
    const raw = summarizeReportSectionCoverage(state.coverageRows);
    const coverageMap = new Map(raw.map((row) => [row.section, row.count] as const));

    if (state.reportSections.length === 0) {
      return raw.slice(0, 12);
    }

    return state.reportSections.map((section) => ({
      section: section.name,
      count: coverageMap.get(section.name) ?? 0,
    }));
  }, [state.coverageRows, state.reportSections]);

  const evidenceTypeTotal = useMemo(() => {
    return sumNumbers(evidenceTypeSummary.map((row) => row.total));
  }, [evidenceTypeSummary]);

  return (
    <>
      <section className="page-card dashboard-shell">
        <span className="eyebrow">Analytics</span>
        <h2>In-app analytics dashboard</h2>
        <p>
          This dashboard is built into CROSS and reads directly from your Supabase
          evidence data. No Power BI setup is required.
        </p>

        <div className="dashboard-header-grid">
          <article className="dashboard-focus-card">
            <div className="report-section-heading">
              <h3>Reporting cycle focus</h3>
              <span className="helper">
                Refreshed: {formatDateTime(state.lastRefreshedAt)}
              </span>
            </div>

            <div className="dashboard-focus-grid">
              <div className="field">
                <label htmlFor="analytics-quarter">Quarter</label>
                <select
                  id="analytics-quarter"
                  onChange={(event) => setQuarter(event.target.value as QuarterLabel)}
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
                <label htmlFor="analytics-year">Reporting year</label>
                <input
                  id="analytics-year"
                  min={2000}
                  onChange={(event) => {
                    const nextYear = Number.parseInt(event.target.value, 10);
                    if (!Number.isNaN(nextYear)) {
                      setYear(nextYear);
                    }
                  }}
                  step={1}
                  type="number"
                  value={year}
                />
              </div>
            </div>

            <div className="dashboard-inline-summary">
              <span>
                Date range: {dateRange.startDate} to {dateRange.endDate}
              </span>
              <span>{state.counts.totalEvidence} evidence item(s)</span>
              <span>{formatPercent(verificationRate)} verified</span>
            </div>

            <div className="upload-action-row">
              <button
                className="button-secondary"
                disabled={isLoading}
                onClick={() => void loadDashboard()}
                type="button"
              >
                {isLoading ? "Refreshing..." : "Refresh dashboard"}
              </button>
              <Link className="button-secondary" href="/app/reports">
                Open report drafts
              </Link>
            </div>
          </article>

          <article
            className={`dashboard-metric-card ${healthScore >= 70 ? "dashboard-metric-card-positive" : ""}`}
          >
            <div className="report-section-heading">
              <h3>Report health score</h3>
              <span className="helper">{healthLabel(healthScore)}</span>
            </div>
            <strong className="dashboard-metric-value">{healthScore}</strong>
            <div className="analytics-meter" aria-label="Report health score meter">
              <div
                className="analytics-meter-fill"
                style={{ width: `${healthScore}%` }}
              />
            </div>
            <p className="helper">
              Based on verification (40%), report mapping (40%), and keywords (20%).
            </p>
          </article>
        </div>

        {errorMessage ? (
          <div className="upload-alert upload-alert-warning" role="status">
            <strong>Dashboard load warning.</strong>
            <span>{errorMessage}</span>
          </div>
        ) : null}
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">KPIs</span>
        <h2>Evidence health for {quarter} {year}</h2>
        <p>
          These metrics show whether your evidence library is report-ready (verified,
          searchable, and mapped to the quarterly template).
        </p>

        {isLoading ? (
          <div className="library-empty-state">Loading analytics...</div>
        ) : (
          <div className="dashboard-metric-grid">
            <article className="dashboard-metric-card">
              <span className="dashboard-metric-label">Total evidence</span>
              <strong className="dashboard-metric-value">
                {state.counts.totalEvidence}
              </strong>
              <p className="helper">All evidence items captured for this reporting cycle.</p>
            </article>

            <article className="dashboard-metric-card dashboard-metric-card-positive">
              <span className="dashboard-metric-label">Verified evidence</span>
              <strong className="dashboard-metric-value">
                {state.counts.verifiedEvidence}
              </strong>
              <div className="analytics-meter" aria-label="Verification rate meter">
                <div
                  className="analytics-meter-fill"
                  style={{ width: `${clampPercent(verificationRate * 100)}%` }}
                />
              </div>
              <p className="helper">
                {formatPercent(verificationRate)} of evidence is verified and safe to reuse.
              </p>
              <Link
                className="button-secondary dashboard-card-link"
                href={`/app/verification?quarter=${encodeURIComponent(
                  quarter,
                )}&year=${encodeURIComponent(String(year))}`}
              >
                Open verification queue
              </Link>
            </article>

            <article className="dashboard-metric-card">
              <span className="dashboard-metric-label">Missing keywords</span>
              <strong className="dashboard-metric-value">
                {state.counts.missingKeywords}
              </strong>
              <div className="analytics-meter" aria-label="Keyword completeness meter">
                <div
                  className="analytics-meter-fill"
                  style={{ width: `${clampPercent(keywordRate * 100)}%` }}
                />
              </div>
              <p className="helper">
                {formatPercent(keywordRate)} of evidence has keywords for faster retrieval.
              </p>
              <Link
                className="button-secondary dashboard-card-link"
                href={buildQualityLink("missingKeywords", { quarter, year })}
              >
                Fix keyword gaps
              </Link>
            </article>

            <article className="dashboard-metric-card">
              <span className="dashboard-metric-label">Missing report mapping</span>
              <strong className="dashboard-metric-value">
                {state.counts.unmappedEvidence}
              </strong>
              <div className="analytics-meter" aria-label="Report mapping meter">
                <div
                  className="analytics-meter-fill"
                  style={{ width: `${clampPercent(mappingRate * 100)}%` }}
                />
              </div>
              <p className="helper">
                {formatPercent(mappingRate)} of evidence is mapped to report sections.
              </p>
              <Link
                className="button-secondary dashboard-card-link"
                href={buildQualityLink("missingReportMapping", { quarter, year })}
              >
                Map evidence to the template
              </Link>
            </article>
          </div>
        )}
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">Breakdowns</span>
        <h2>Where the gaps are</h2>
        <p>Use these breakdowns to decide which partner/theme needs attention first.</p>

        {isLoading ? (
          <div className="library-empty-state">Loading breakdowns...</div>
        ) : (
          <div className="dashboard-header-grid">
            <article className="dashboard-focus-card">
              <div className="report-section-heading">
                <h3>Partners (top 12)</h3>
                <span className="helper">Sorted by unverified backlog.</span>
              </div>
              {partnerSummary.length === 0 ? (
                <div className="library-empty-state">No partner data for this cycle yet.</div>
              ) : (
                <div className="library-table-wrap">
                  <table className="library-table">
                    <thead>
                      <tr>
                        <th>Partner</th>
                        <th>Total</th>
                        <th>Verified</th>
                        <th>Unverified</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {partnerSummary.map((row) => (
                        <tr key={row.id}>
                          <td className="library-primary-cell">
                            <strong>
                              <Link
                                className="library-row-link"
                                href={`/app/library?partnerId=${encodeURIComponent(
                                  row.id,
                                )}&quarter=${encodeURIComponent(
                                  quarter,
                                )}&year=${encodeURIComponent(String(year))}`}
                              >
                                {row.label}
                              </Link>
                            </strong>
                          </td>
                          <td>{row.total}</td>
                          <td>{row.verified}</td>
                          <td>{row.unverified}</td>
                          <td>
                            <div className="analytics-meter analytics-meter-tight">
                              <div
                                className="analytics-meter-fill"
                                style={{
                                  width: `${clampPercent(row.verificationRate * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="helper">{formatPercent(row.verificationRate)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="dashboard-focus-card">
              <div className="report-section-heading">
                <h3>Themes (top 12)</h3>
                <span className="helper">Sorted by unverified backlog.</span>
              </div>
              {themeSummary.length === 0 ? (
                <div className="library-empty-state">No theme data for this cycle yet.</div>
              ) : (
                <div className="library-table-wrap">
                  <table className="library-table">
                    <thead>
                      <tr>
                        <th>Theme</th>
                        <th>Total</th>
                        <th>Verified</th>
                        <th>Unverified</th>
                        <th>Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {themeSummary.map((row) => (
                        <tr key={row.id}>
                          <td className="library-primary-cell">
                            <strong>
                              <Link
                                className="library-row-link"
                                href={`/app/library?themeId=${encodeURIComponent(
                                  row.id,
                                )}&quarter=${encodeURIComponent(
                                  quarter,
                                )}&year=${encodeURIComponent(String(year))}`}
                              >
                                {row.label}
                              </Link>
                            </strong>
                          </td>
                          <td>{row.total}</td>
                          <td>{row.verified}</td>
                          <td>{row.unverified}</td>
                          <td>
                            <div className="analytics-meter analytics-meter-tight">
                              <div
                                className="analytics-meter-fill"
                                style={{
                                  width: `${clampPercent(row.verificationRate * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="helper">{formatPercent(row.verificationRate)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </div>
        )}
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">Coverage</span>
        <h2>Evidence mix and template coverage</h2>
        <p>
          A healthy quarter usually has a mix of note evidence and files, and evidence
          mapped across multiple report sections.
        </p>

        {isLoading ? (
          <div className="library-empty-state">Loading coverage...</div>
        ) : (
          <div className="dashboard-header-grid">
            <article className="dashboard-focus-card">
              <div className="report-section-heading">
                <h3>Evidence type mix</h3>
                <span className="helper">
                  Based on {state.coverageRows.length} evidence row(s) loaded.
                </span>
              </div>

              {evidenceTypeSummary.length === 0 ? (
                <div className="library-empty-state">No evidence captured for this cycle yet.</div>
              ) : (
                <div className="analytics-bar-list" role="list">
                  {evidenceTypeSummary.map((row) => {
                    const percent =
                      evidenceTypeTotal > 0 ? (row.total / evidenceTypeTotal) * 100 : 0;
                    return (
                      <div className="analytics-bar-row" key={row.evidenceType} role="listitem">
                        <Link
                          className="analytics-bar-label library-row-link"
                          href={`/app/library?evidenceType=${encodeURIComponent(
                            row.evidenceType,
                          )}&quarter=${encodeURIComponent(
                            quarter,
                          )}&year=${encodeURIComponent(String(year))}`}
                        >
                          {row.evidenceType}
                        </Link>
                        <div className="analytics-bar-track" aria-hidden="true">
                          <div
                            className="analytics-bar-fill"
                            style={{ width: `${clampPercent(percent)}%` }}
                          />
                        </div>
                        <span className="analytics-bar-value">{row.total}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>

            <article className="dashboard-focus-card">
              <div className="report-section-heading">
                <h3>Top report sections (mapped)</h3>
                <span className="helper">Counts evidence mapped to each section name.</span>
              </div>

              {sectionCoverage.length === 0 ? (
                <div className="library-empty-state">
                  No mapped evidence found yet. Open an evidence item and add report-section
                  mapping.
                </div>
              ) : (
                <div className="analytics-bar-list" role="list">
                  {sectionCoverage.map((row) => (
                    <div className="analytics-bar-row" key={row.section} role="listitem">
                      <Link
                        className="analytics-bar-label library-row-link"
                        href={`/app/library?reportSection=${encodeURIComponent(
                          row.section,
                        )}&quarter=${encodeURIComponent(
                          quarter,
                        )}&year=${encodeURIComponent(String(year))}`}
                      >
                        {row.section}
                      </Link>
                      <div className="analytics-bar-track" aria-hidden="true">
                        <div
                          className="analytics-bar-fill"
                          style={{
                            width: `${clampPercent(
                              state.counts.mappedEvidence > 0
                                ? (row.count / state.counts.mappedEvidence) * 100
                                : 0,
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="analytics-bar-value">{row.count}</span>
                    </div>
                  ))}
                </div>
              )}

              <Link
                className="button-secondary dashboard-card-link"
                href={`/app/library?quarter=${encodeURIComponent(
                  quarter,
                )}&year=${encodeURIComponent(String(year))}`}
              >
                Open evidence library
              </Link>
            </article>
          </div>
        )}
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">Recent</span>
        <h2>Recent evidence</h2>
        <p>Quickly jump to newly captured evidence items for cleanup and mapping.</p>

        {isLoading ? (
          <div className="library-empty-state">Loading recent evidence...</div>
        ) : state.recentEvidence.length === 0 ? (
          <div className="library-empty-state">
            No evidence found for this cycle yet. Start with{" "}
            <Link className="library-row-link" href="/app/upload">
              Upload Evidence
            </Link>
            .
          </div>
        ) : (
          <div className="library-table-wrap">
            <table className="library-table">
              <thead>
                <tr>
                  <th>Evidence</th>
                  <th>Partner / Theme</th>
                  <th>Type</th>
                  <th>Verified</th>
                  <th>Report Sections</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.recentEvidence.map((row) => (
                  <tr key={row.evidence_id}>
                    <td className="library-primary-cell">
                      <strong>{row.title || row.evidence_id}</strong>
                      <span>
                        Event: {row.event_date || "Unknown"} | Added:{" "}
                        {formatDateTime(row.created_at)}
                      </span>
                    </td>
                    <td>
                      {(row.partner_name || "Unknown partner") +
                        " / " +
                        (row.theme_name || "Unknown theme")}
                    </td>
                    <td className="library-uppercase">{row.evidence_type || "-"}</td>
                    <td>
                      <span
                        className={`status-pill ${row.verified ? "status-ready" : "status-pending"}`}
                      >
                        {row.verified ? "Verified" : "Unverified"}
                      </span>
                    </td>
                    <td>{row.report_section_names || "-"}</td>
                    <td>
                      <Link
                        className="button-secondary library-row-action"
                        href={`/app/library/${row.evidence_id}`}
                      >
                        Open detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
