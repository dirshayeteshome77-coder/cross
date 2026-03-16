import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDashboardBlockers,
  summarizeDashboardEvidence,
  summarizeDraftReadiness,
  type DashboardEvidenceRow,
} from "@/lib/home-dashboard";
import {
  createDefaultReportFilters,
  createEmptyReportContent,
} from "@/lib/reports";
import type { ReportDraftRow } from "@/lib/supabase/types";

test("summarizeDashboardEvidence builds totals and partner/theme coverage", () => {
  const rows: DashboardEvidenceRow[] = [
    {
      id: "ev-1",
      title: "Verified partner item",
      verified: true,
      keywords: "impact, youth",
      partner_id: "partner-a",
      theme_id: "theme-x",
      partner_name: "Partner A",
      theme_name: "Theme X",
      has_report_mapping: true,
    },
    {
      id: "ev-2",
      title: "Unverified note",
      verified: false,
      keywords: null,
      partner_id: "partner-a",
      theme_id: "theme-y",
      partner_name: "Partner A",
      theme_name: "Theme Y",
      has_report_mapping: false,
    },
    {
      id: "ev-3",
      title: "Mapped but missing keywords",
      verified: true,
      keywords: "   ",
      partner_id: "partner-b",
      theme_id: "theme-y",
      partner_name: "Partner B",
      theme_name: "Theme Y",
      has_report_mapping: true,
    },
  ];

  const summary = summarizeDashboardEvidence(rows);

  assert.deepEqual(
    {
      total: summary.total,
      verified: summary.verified,
      unverified: summary.unverified,
      missingKeywords: summary.missingKeywords,
      missingReportMapping: summary.missingReportMapping,
    },
    {
      total: 3,
      verified: 2,
      unverified: 1,
      missingKeywords: 2,
      missingReportMapping: 1,
    },
  );

  assert.deepEqual(summary.byPartner[0], {
    id: "partner-a",
    label: "Partner A",
    total: 2,
    verified: 1,
    unverified: 1,
    missingKeywords: 1,
    missingReportMapping: 1,
  });
  assert.deepEqual(summary.byTheme[0], {
    id: "theme-y",
    label: "Theme Y",
    total: 2,
    verified: 1,
    unverified: 1,
    missingKeywords: 2,
    missingReportMapping: 1,
  });
});

test("buildDashboardBlockers sorts the biggest blockers first", () => {
  const blockers = buildDashboardBlockers({
    unverified: 4,
    missingKeywords: 7,
    missingReportMapping: 4,
  });

  assert.deepEqual(
    blockers.map((blocker) => [blocker.key, blocker.count]),
    [
      ["missingKeywords", 7],
      ["unverified", 4],
      ["missingReportMapping", 4],
    ],
  );
});

test("summarizeDraftReadiness uses the latest draft and counts progress", () => {
  const olderContent = createEmptyReportContent();
  olderContent.section1.externalContext = "Older content";

  const latestContent = createEmptyReportContent();
  latestContent.section1.externalContext = "Quarter context";
  latestContent.section5.cards[0].narrative = "Gender work completed.";
  latestContent.section8.recommendations = ["Strengthen partner follow-up"];
  latestContent.section6.primaryStory.photoEvidenceId = "ev-photo-1";
  latestContent.section9.nextQuarterPriorities = ["Complete field validation"];

  const drafts: ReportDraftRow[] = [
    {
      id: "draft-older",
      quarter: "Q2",
      year: 2026,
      filters_json: createDefaultReportFilters("Q2", 2026),
      content_json: olderContent,
      created_at: "2026-07-05T09:00:00.000Z",
      updated_at: "2026-07-08T09:00:00.000Z",
    },
    {
      id: "draft-latest",
      quarter: "Q2",
      year: 2026,
      filters_json: {
        ...createDefaultReportFilters("Q2", 2026),
        partnerIds: ["partner-a", "partner-b"],
        themeIds: ["theme-x"],
      },
      content_json: latestContent,
      created_at: "2026-07-06T09:00:00.000Z",
      updated_at: "2026-07-11T12:30:00.000Z",
    },
  ];

  const summary = summarizeDraftReadiness(drafts);

  assert.deepEqual(summary, {
    draftCount: 2,
    latestDraftId: "draft-latest",
    latestUpdatedAt: "2026-07-11T12:30:00.000Z",
    sectionsStarted: 5,
    totalSections: 9,
    evidenceUsed: 1,
    partnerFilterCount: 2,
    themeFilterCount: 1,
  });
});
