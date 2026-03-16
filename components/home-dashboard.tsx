"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildDashboardBlockers,
  summarizeDashboardEvidence,
  summarizeDraftReadiness,
  type DashboardEvidenceRow,
  type DashboardEvidenceSummary,
  type DraftReadinessSummary,
} from "@/lib/home-dashboard";
import {
  getCurrentReportingQuarterAndYear,
  QUARTER_OPTIONS,
} from "@/lib/reports";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { QuarterLabel, ReportDraftRow } from "@/lib/supabase/types";

type HomeDashboardProps = {
  envChecklist: Array<{
    key: string;
    label: string;
    configured: boolean;
  }>;
};

type EvidenceJoinedName = {
  name: string;
};

type JoinedDashboardEvidenceRow = Omit<DashboardEvidenceRow, "has_report_mapping"> & {
  partner?: EvidenceJoinedName | EvidenceJoinedName[] | null;
  theme?: EvidenceJoinedName | EvidenceJoinedName[] | null;
};

type DashboardData = {
  evidenceSummary: DashboardEvidenceSummary;
  draftSummary: DraftReadinessSummary;
  lastRefreshedAt: string | null;
};

const DASHBOARD_EVIDENCE_SELECT = `
  id,
  title,
  keywords,
  verified,
  partner_id,
  theme_id,
  partner:partners(name),
  theme:themes(name)
`;

const DASHBOARD_BATCH_SIZE = 500;

const EMPTY_DASHBOARD_DATA: DashboardData = {
  evidenceSummary: summarizeDashboardEvidence([]),
  draftSummary: summarizeDraftReadiness([]),
  lastRefreshedAt: null,
};

function firstJoinedName(
  value: EvidenceJoinedName | EvidenceJoinedName[] | null | undefined,
) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0]?.name : value.name;
}

function mapJoinedDashboardEvidenceRows(rows: JoinedDashboardEvidenceRow[]) {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    verified: row.verified,
    keywords: row.keywords,
    partner_id: row.partner_id,
    theme_id: row.theme_id,
    partner_name: firstJoinedName(row.partner),
    theme_name: firstJoinedName(row.theme),
    has_report_mapping: false,
  }));
}

async function fetchDashboardEvidenceRows(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  quarter: QuarterLabel;
  year: number;
}) {
  const rows: DashboardEvidenceRow[] = [];
  let totalCount = 0;
  let from = 0;

  while (true) {
    let query =
      from === 0
        ? input.supabase
            .from("evidence_items")
            .select(DASHBOARD_EVIDENCE_SELECT, { count: "exact" })
        : input.supabase.from("evidence_items").select(DASHBOARD_EVIDENCE_SELECT);

    query = query
      .eq("quarter", input.quarter)
      .eq("year", input.year)
      .order("verified", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + DASHBOARD_BATCH_SIZE - 1);

    const result = await query;

    if (result.error) {
      throw new Error(result.error.message);
    }

    const batchRows = mapJoinedDashboardEvidenceRows(
      (result.data ?? []) as unknown as JoinedDashboardEvidenceRow[],
    );

    rows.push(...batchRows);

    if (from === 0) {
      totalCount = result.count ?? batchRows.length;
    }

    if (batchRows.length < DASHBOARD_BATCH_SIZE || rows.length >= totalCount) {
      break;
    }

    from += DASHBOARD_BATCH_SIZE;
  }

  return rows;
}

async function fetchMappedEvidenceIds(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  evidenceIds: string[];
}) {
  if (input.evidenceIds.length === 0) {
    return new Set<string>();
  }

  const mappedEvidenceIds = new Set<string>();

  for (let from = 0; from < input.evidenceIds.length; from += DASHBOARD_BATCH_SIZE) {
    const chunk = input.evidenceIds.slice(from, from + DASHBOARD_BATCH_SIZE);
    const result = await input.supabase
      .from("evidence_item_report_sections")
      .select("evidence_item_id")
      .in("evidence_item_id", chunk);

    if (result.error) {
      throw new Error(result.error.message);
    }

    for (const row of result.data ?? []) {
      if (row.evidence_item_id) {
        mappedEvidenceIds.add(row.evidence_item_id);
      }
    }
  }

  return mappedEvidenceIds;
}

async function fetchCycleDrafts(input: {
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  quarter: QuarterLabel;
  year: number;
}) {
  const result = await input.supabase
    .from("report_drafts")
    .select("id, quarter, year, filters_json, content_json, created_at, updated_at")
    .eq("quarter", input.quarter)
    .eq("year", input.year)
    .order("updated_at", { ascending: false });

  if (result.error) {
    throw new Error(result.error.message);
  }

  return (result.data ?? []) as ReportDraftRow[];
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

function buildDashboardActionHref(
  key: "unverified" | "missingKeywords" | "missingReportMapping" | "verified",
  cycle: { quarter: QuarterLabel; year: number },
) {
  if (key === "unverified") {
    const params = new URLSearchParams({
      quarter: cycle.quarter,
      year: String(cycle.year),
    });

    return `/app/verification?${params.toString()}`;
  }

  const params = new URLSearchParams({
    quarter: cycle.quarter,
    year: String(cycle.year),
  });

  if (key === "missingKeywords") {
    params.set("quality", "missingKeywords");
    return `/app/library?${params.toString()}`;
  }

  if (key === "missingReportMapping") {
    params.set("quality", "missingReportMapping");
    return `/app/library?${params.toString()}`;
  }

  if (key === "verified") {
    params.set("verified", "verified");
  }

  return `/app/library?${params.toString()}`;
}

function buildDashboardActionLabel(
  key: "unverified" | "missingKeywords" | "missingReportMapping" | "verified",
) {
  if (key === "unverified") {
    return "Open verification queue";
  }

  return "Open evidence library";
}

export function HomeDashboard({ envChecklist }: HomeDashboardProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const currentCycle = useMemo(() => getCurrentReportingQuarterAndYear(), []);
  const loadVersionRef = useRef(0);
  const [quarter, setQuarter] = useState<QuarterLabel>(currentCycle.quarter);
  const [year, setYear] = useState<number>(currentCycle.year);
  const [dashboardData, setDashboardData] =
    useState<DashboardData>(EMPTY_DASHBOARD_DATA);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    const loadVersion = loadVersionRef.current + 1;
    loadVersionRef.current = loadVersion;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [evidenceRows, cycleDrafts] = await Promise.all([
        fetchDashboardEvidenceRows({
          supabase,
          quarter,
          year,
        }),
        fetchCycleDrafts({
          supabase,
          quarter,
          year,
        }),
      ]);
      const mappedEvidenceIds = await fetchMappedEvidenceIds({
        supabase,
        evidenceIds: evidenceRows.map((row) => row.id),
      });
      const annotatedEvidenceRows = evidenceRows.map((row) => ({
        ...row,
        has_report_mapping: mappedEvidenceIds.has(row.id),
      }));

      if (loadVersionRef.current !== loadVersion) {
        return;
      }

      setDashboardData({
        evidenceSummary: summarizeDashboardEvidence(annotatedEvidenceRows),
        draftSummary: summarizeDraftReadiness(cycleDrafts),
        lastRefreshedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (loadVersionRef.current !== loadVersion) {
        return;
      }

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Reporting readiness data could not be loaded.",
      );
      setDashboardData(EMPTY_DASHBOARD_DATA);
    } finally {
      if (loadVersionRef.current === loadVersion) {
        setIsLoading(false);
      }
    }
  }, [quarter, supabase, year]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const blockers = useMemo(
    () => buildDashboardBlockers(dashboardData.evidenceSummary),
    [dashboardData.evidenceSummary],
  );
  const latestDraftHref = dashboardData.draftSummary.latestDraftId
    ? `/app/reports/${dashboardData.draftSummary.latestDraftId}`
    : "/app/reports";

  return (
    <>
      <section className="page-card dashboard-shell">
        <span className="eyebrow">Home</span>
        <h2>Reporting readiness dashboard</h2>
        <p>
          Track the active reporting cycle, clear the biggest evidence-quality
          blockers, and jump directly into the next workflow.
        </p>

        <div className="dashboard-header-grid">
          <article className="dashboard-focus-card">
            <div className="report-section-heading">
              <h3>Reporting cycle focus</h3>
              <span className="helper">
                Refreshed: {formatDateTime(dashboardData.lastRefreshedAt)}
              </span>
            </div>
            <div className="dashboard-focus-grid">
              <div className="field">
                <label htmlFor="home-quarter">Quarter</label>
                <select
                  id="home-quarter"
                  onChange={(event) =>
                    setQuarter(event.target.value as QuarterLabel)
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
                <label htmlFor="home-year">Reporting year</label>
                <input
                  id="home-year"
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
              <span>{dashboardData.evidenceSummary.total} evidence item(s)</span>
              <span>{dashboardData.evidenceSummary.byPartner.length} partner scope(s)</span>
              <span>{dashboardData.evidenceSummary.byTheme.length} theme scope(s)</span>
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
            </div>
          </article>

          <article className="dashboard-quick-actions-card">
            <div className="report-section-heading">
              <h3>Quick actions</h3>
              <span className="helper">Move directly into the next workflow.</span>
            </div>
            <div className="dashboard-quick-actions-grid">
              <Link className="dashboard-quick-action-link" href="/app/upload">
                <strong>Upload evidence</strong>
                <span>Add new items to the current reporting cycle.</span>
              </Link>
              <Link
                className="dashboard-quick-action-link"
                href={`/app/library?quarter=${encodeURIComponent(
                  quarter,
                )}&year=${encodeURIComponent(String(year))}`}
              >
                <strong>Review library</strong>
                <span>Search verified evidence and clean metadata gaps.</span>
              </Link>
              <Link
                className="dashboard-quick-action-link"
                href={`/app/verification?quarter=${encodeURIComponent(
                  quarter,
                )}&year=${encodeURIComponent(String(year))}`}
              >
                <strong>Clear backlog</strong>
                <span>Work through evidence that still needs verification.</span>
              </Link>
              <Link className="dashboard-quick-action-link" href={latestDraftHref}>
                <strong>
                  {dashboardData.draftSummary.latestDraftId
                    ? "Open current draft"
                    : "Open report drafts"}
                </strong>
                <span>
                  {dashboardData.draftSummary.latestDraftId
                    ? "Resume the latest draft for this reporting cycle."
                    : "Create or resume a draft for this reporting cycle."}
                </span>
              </Link>
            </div>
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
        <span className="eyebrow">Blockers</span>
        <h2>Evidence blockers for {quarter} {year}</h2>
        <p>
          Start with the biggest blockers first so verified, report-ready evidence
          stays easy to retrieve.
        </p>

        {isLoading ? (
          <div className="library-empty-state">Loading reporting readiness...</div>
        ) : (
          <div className="dashboard-metric-grid">
            {blockers.map((blocker) => (
              <article className="dashboard-metric-card" key={blocker.key}>
                <span className="dashboard-metric-label">{blocker.label}</span>
                <strong className="dashboard-metric-value">{blocker.count}</strong>
                <p className="helper">
                  {blocker.key === "unverified"
                    ? "Evidence waiting for verification before it can be reused confidently."
                    : blocker.key === "missingKeywords"
                      ? "Evidence that still needs keywords for stronger retrieval."
                      : "Evidence that is not yet mapped to a report section."}
                </p>
                <Link
                  className="button-secondary dashboard-card-link"
                  href={buildDashboardActionHref(blocker.key, { quarter, year })}
                >
                  {buildDashboardActionLabel(blocker.key)}
                </Link>
              </article>
            ))}

            <article className="dashboard-metric-card dashboard-metric-card-positive">
              <span className="dashboard-metric-label">Verified evidence ready</span>
              <strong className="dashboard-metric-value">
                {dashboardData.evidenceSummary.verified}
              </strong>
              <p className="helper">
                Verified evidence already ready for reporting reuse in this cycle.
              </p>
              <Link
                className="button-secondary dashboard-card-link"
                href={buildDashboardActionHref("verified", { quarter, year })}
              >
                {buildDashboardActionLabel("verified")}
              </Link>
            </article>
          </div>
        )}
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">Coverage</span>
        <h2>Evidence by partner and theme</h2>
        <p>
          Use this to spot thin partner or theme coverage before report drafting
          starts.
        </p>

        <div className="page-grid">
          <article className="page-panel">
            <div className="report-section-heading">
              <h3>Partner coverage</h3>
              <span className="helper">
                {dashboardData.evidenceSummary.byPartner.length} partner group(s)
              </span>
            </div>

            {isLoading ? (
              <div className="library-empty-state">Loading partner coverage...</div>
            ) : dashboardData.evidenceSummary.byPartner.length === 0 ? (
              <div className="library-empty-state">
                No evidence found for the selected reporting cycle.
              </div>
            ) : (
              <div className="dashboard-coverage-list">
                {dashboardData.evidenceSummary.byPartner.map((row) => (
                  <div className="dashboard-coverage-row" key={row.id}>
                    <div>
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
                      <span className="helper">
                        Verified {row.verified} / {row.total}
                      </span>
                    </div>
                    <div className="dashboard-coverage-metrics">
                      <span>{row.unverified} unverified</span>
                      <span>{row.missingKeywords} keyword gap</span>
                      <span>{row.missingReportMapping} mapping gap</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="page-panel">
            <div className="report-section-heading">
              <h3>Theme coverage</h3>
              <span className="helper">
                {dashboardData.evidenceSummary.byTheme.length} theme group(s)
              </span>
            </div>

            {isLoading ? (
              <div className="library-empty-state">Loading theme coverage...</div>
            ) : dashboardData.evidenceSummary.byTheme.length === 0 ? (
              <div className="library-empty-state">
                No evidence found for the selected reporting cycle.
              </div>
            ) : (
              <div className="dashboard-coverage-list">
                {dashboardData.evidenceSummary.byTheme.map((row) => (
                  <div className="dashboard-coverage-row" key={row.id}>
                    <div>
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
                      <span className="helper">
                        Verified {row.verified} / {row.total}
                      </span>
                    </div>
                    <div className="dashboard-coverage-metrics">
                      <span>{row.unverified} unverified</span>
                      <span>{row.missingKeywords} keyword gap</span>
                      <span>{row.missingReportMapping} mapping gap</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>
      </section>

      <section className="page-card dashboard-shell">
        <span className="eyebrow">Draft</span>
        <h2>Draft readiness snapshot</h2>
        <p>
          Keep the current reporting cycle moving by checking draft coverage before
          final export work begins.
        </p>

        <div className="page-grid">
          <article className="page-panel">
            <div className="report-section-heading">
              <h3>Current cycle draft</h3>
              <span
                className={`status-pill ${
                  dashboardData.draftSummary.latestDraftId
                    ? "status-ready"
                    : "status-pending"
                }`}
              >
                {dashboardData.draftSummary.latestDraftId
                  ? "Draft active"
                  : "Draft missing"}
              </span>
            </div>

            {isLoading ? (
              <div className="library-empty-state">Loading draft readiness...</div>
            ) : dashboardData.draftSummary.latestDraftId ? (
              <div className="dashboard-stat-list">
                <div className="dashboard-stat-row">
                  <span>Drafts in cycle</span>
                  <strong>{dashboardData.draftSummary.draftCount}</strong>
                </div>
                <div className="dashboard-stat-row">
                  <span>Sections started</span>
                  <strong>
                    {dashboardData.draftSummary.sectionsStarted} /{" "}
                    {dashboardData.draftSummary.totalSections}
                  </strong>
                </div>
                <div className="dashboard-stat-row">
                  <span>Evidence attached</span>
                  <strong>{dashboardData.draftSummary.evidenceUsed}</strong>
                </div>
                <div className="dashboard-stat-row">
                  <span>Partner filters</span>
                  <strong>{dashboardData.draftSummary.partnerFilterCount}</strong>
                </div>
                <div className="dashboard-stat-row">
                  <span>Theme filters</span>
                  <strong>{dashboardData.draftSummary.themeFilterCount}</strong>
                </div>
                <div className="dashboard-stat-row">
                  <span>Latest update</span>
                  <strong>
                    {formatDateTime(dashboardData.draftSummary.latestUpdatedAt)}
                  </strong>
                </div>
                <Link className="button-secondary dashboard-card-link" href={latestDraftHref}>
                  Open current draft
                </Link>
              </div>
            ) : (
              <div className="dashboard-empty-block">
                <p className="helper">
                  No report draft exists yet for {quarter} {year}. Start one before
                  quarterly reporting work stacks up.
                </p>
                <Link className="button-secondary dashboard-card-link" href="/app/reports">
                  Open report drafts
                </Link>
              </div>
            )}
          </article>

          <article className="page-panel">
            <div className="report-section-heading">
              <h3>Configuration readiness</h3>
              <span className="helper">Baseline app access requirements.</span>
            </div>
            <ul className="status-list">
              {envChecklist.map((item) => (
                <li className="status-item" key={item.key}>
                  <span>{item.label}</span>
                  <span
                    className={`status-pill ${
                      item.configured ? "status-ready" : "status-pending"
                    }`}
                  >
                    {item.configured ? "Configured" : "Pending"}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>
    </>
  );
}
