"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  countStartedReportSections,
  createDefaultReportFilters,
  createEmptyReportContent,
  getUpcomingReportingQuarterAndYear,
  parseReportContentJson,
  QUARTER_OPTIONS,
} from "@/lib/reports";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import { collectUsedEvidenceIdsFromReportContent } from "@/lib/report-evidence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { QuarterLabel, ReportDraftRow } from "@/lib/supabase/types";

function formatDateTime(value: string) {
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

export function ReportDraftsHub() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const upcomingCycle = useMemo(() => getUpcomingReportingQuarterAndYear(), []);
  const [drafts, setDrafts] = useState<ReportDraftRow[]>([]);
  const [targetQuarter, setTargetQuarter] = useState<QuarterLabel>(upcomingCycle.quarter);
  const [targetYear, setTargetYear] = useState<number>(upcomingCycle.year);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadDrafts = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await supabase
        .from("report_drafts")
        .select("id, quarter, year, filters_json, content_json, created_at, updated_at")
        .order("updated_at", { ascending: false });

      if (result.error) {
        throw new Error(result.error.message);
      }

      setDrafts(result.data ?? []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Quarterly report drafts could not load.",
      );
      setDrafts([]);
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  const latestTargetDraft = useMemo(() => {
    return drafts.find(
      (draft) => draft.quarter === targetQuarter && draft.year === targetYear,
    );
  }, [drafts, targetQuarter, targetYear]);

  const draftMetricsById = useMemo(() => {
    const metrics = new Map<
      string,
      {
        sectionsStarted: number;
        evidenceUsed: number;
      }
    >();

    for (const draft of drafts) {
      const content = parseReportContentJson(draft.content_json);
      metrics.set(draft.id, {
        sectionsStarted: countStartedReportSections(content),
        evidenceUsed: collectUsedEvidenceIdsFromReportContent(content).length,
      });
    }

    return metrics;
  }, [drafts]);

  const handleCreateDraft = async () => {
    setIsCreating(true);
    setErrorMessage(null);

    try {
      const quarter = targetQuarter;
      const year = targetYear;
      const existingDraftResult = await supabase
        .from("report_drafts")
        .select("id")
        .eq("quarter", quarter)
        .eq("year", year)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingDraftResult.error) {
        throw new Error(existingDraftResult.error.message);
      }

      if (existingDraftResult.data?.id) {
        router.push(`/app/reports/${existingDraftResult.data.id}`);
        return;
      }

      const payload = {
        quarter,
        year,
        filtersJson: createDefaultReportFilters(quarter, year),
        contentJson: createEmptyReportContent(),
      };

      const result = await authenticatedJsonFetch<{
        ok: boolean;
        draftId: string;
      }>("/api/reports/drafts", {
        method: "POST",
        body: payload,
      });

      router.push(`/app/reports/${result.draftId}`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not create a report draft.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <section className="page-card library-shell">
      <span className="eyebrow">Slice 5</span>
      <h2>Quarterly Report Builder</h2>
      <p>
        Create or resume quarterly report drafts. Draft creation defaults to the
        upcoming reporting cycle, but you can select any quarter and reporting year
        before creating.
      </p>

      <div className="dashboard-focus-grid">
        <div className="field">
          <label htmlFor="draft-quarter">Quarter</label>
          <select
            id="draft-quarter"
            onChange={(event) => setTargetQuarter(event.target.value as QuarterLabel)}
            value={targetQuarter}
          >
            {QUARTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="draft-year">Reporting year</label>
          <input
            id="draft-year"
            max={2100}
            min={2000}
            onChange={(event) => {
              const nextYear = Number.parseInt(event.target.value, 10);

              if (!Number.isNaN(nextYear)) {
                setTargetYear(nextYear);
              }
            }}
            type="number"
            value={targetYear}
          />
        </div>
      </div>

      <div className="upload-action-row">
        <button
          className="button-primary"
          disabled={isCreating}
          onClick={() => void handleCreateDraft()}
          type="button"
        >
          {isCreating
            ? "Preparing draft..."
            : latestTargetDraft
              ? `Open ${targetQuarter} ${targetYear} draft`
              : `Create ${targetQuarter} ${targetYear} draft`}
        </button>
        <button
          className="button-secondary"
          disabled={isLoading}
          onClick={() => void loadDrafts()}
          type="button"
        >
          Refresh list
        </button>
      </div>

      {errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Draft action failed.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="library-empty-state">Loading report drafts...</div>
      ) : null}

      {!isLoading && drafts.length === 0 ? (
        <div className="library-empty-state">
          No report drafts found. Create the {upcomingCycle.quarter}{" "}
          {upcomingCycle.year} draft to begin writing.
        </div>
      ) : null}

      {!isLoading && drafts.length > 0 ? (
        <div className="library-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Quarter</th>
                <th>Progress</th>
                <th>Evidence Used</th>
                <th>Last Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((draft) => (
                <tr key={draft.id}>
                  <td>
                    {draft.quarter} {draft.year}
                    {draft.quarter === upcomingCycle.quarter &&
                    draft.year === upcomingCycle.year ? (
                      <>
                        {" "}
                        <span className="status-pill status-ready">Upcoming</span>
                      </>
                    ) : null}
                  </td>
                  <td>
                    {(() => {
                      const metrics = draftMetricsById.get(draft.id);
                      const sectionsStarted = metrics?.sectionsStarted ?? 0;
                      const percent = Math.min(
                        100,
                        Math.max(0, (sectionsStarted / 9) * 100),
                      );

                      return (
                        <>
                          <div className="analytics-meter analytics-meter-tight" aria-hidden="true">
                            <div
                              className="analytics-meter-fill"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span className="helper">
                            {sectionsStarted} / 9 sections
                          </span>
                        </>
                      );
                    })()}
                  </td>
                  <td>{draftMetricsById.get(draft.id)?.evidenceUsed ?? 0}</td>
                  <td>{formatDateTime(draft.updated_at)}</td>
                  <td>
                    <Link
                      className="button-secondary library-row-action"
                      href={`/app/reports/${draft.id}`}
                    >
                      Open draft
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
