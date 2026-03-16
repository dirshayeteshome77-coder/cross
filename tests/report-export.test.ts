import assert from "node:assert/strict";
import test from "node:test";
import { createReportHtmlExport } from "@/lib/report-export";
import { createDefaultReportFilters, createEmptyReportContent } from "@/lib/reports";

test("createReportHtmlExport renders structured sections, bullets, and evidence references", () => {
  const content = createEmptyReportContent();

  content.country = "Kenya";
  content.section1.externalContext = "External summary";
  content.section1.internalContext = "Internal summary";
  content.section1.evidenceIds = ["e-1"];
  content.section2.rows = [
    {
      id: "tracking-1",
      activityIndicatorLabel: "Indicator A",
      result: "14",
      notes: "Strong progress",
      evidenceIds: ["e-row-1"],
    },
  ];
  content.section4.volunteerNarratives = [
    {
      id: "volunteer-1",
      volunteerName: "Volunteer A",
      keyAchievements: "Led local training rollout.",
      evidenceIds: ["e-vol-1"],
    },
  ];
  content.section5.cards[0] = {
    ...content.section5.cards[0],
    narrative: "Gender equality actions completed.",
    evidenceIds: ["e-gender-1"],
  };
  content.section6.primaryStory = {
    title: "Story A",
    narrative: "A short success story.",
    photoEvidenceId: "e-photo",
    photoCaption: "Community workshop",
  };
  content.section6.secondStoryEnabled = true;
  content.section6.secondStory = {
    title: "Story B",
    narrative: "A second short success story.",
    photoEvidenceId: "e-photo-2",
    photoCaption: "Youth event",
  };
  content.section8.pairs = [
    {
      id: "pair-1",
      challenge: "Challenge A",
      mitigation: "Mitigation A",
    },
  ];
  content.section8.recommendations = ["Lesson 1", "Lesson 2"];
  content.section9.lastQuarterUpdates = ["Update 1"];
  content.section9.nextQuarterPriorities = ["Next 1"];

  const html = createReportHtmlExport({
    quarter: "Q2",
    year: 2026,
    filters: createDefaultReportFilters("Q2", 2026),
    content,
    evidenceRows: [
      { id: "e-1", title: "Context note" },
      { id: "e-row-1", title: "Indicator evidence" },
      { id: "e-vol-1", title: "Volunteer narrative evidence" },
      { id: "e-gender-1", title: "Gender evidence" },
      { id: "e-photo", title: "Story photo" },
      { id: "e-photo-2", title: "Second story photo" },
    ],
  });

  assert.match(html, /Quarterly Country Report/);
  assert.match(html, /Country:<\/strong> Kenya/);
  assert.match(html, /Indicator A/);
  assert.match(html, /Indicator evidence \(e-row-1\)/);
  assert.match(html, /Volunteer A/);
  assert.match(html, /Volunteer narrative evidence \(e-vol-1\)/);
  assert.match(html, /Gender equality actions completed\./);
  assert.match(html, /Gender evidence \(e-gender-1\)/);
  assert.match(html, /Story A/);
  assert.match(html, /Story photo \(e-photo\)/);
  assert.match(html, /Community workshop/);
  assert.match(html, /Story B/);
  assert.match(html, /Second story photo \(e-photo-2\)/);
  assert.match(html, /Youth event/);
  assert.match(html, /Challenge A/);
  assert.match(html, /Lesson 1/);
  assert.match(html, /Update 1/);
  assert.match(html, /Context note \(e-1\)/);
});
