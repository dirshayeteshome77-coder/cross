import type { QuarterLabel } from "@/lib/supabase/types";
import {
  REPORT_COUNTRY,
  REPORT_TITLE,
  type ReportBuilderContent,
  type ReportBuilderFilters,
} from "@/lib/reports";

type ReportExportEvidenceRow = {
  id: string;
  title: string;
};

function escapeHtml(input: string) {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatMultilineHtml(value: string) {
  if (!value.trim()) {
    return "<p><em>Not provided.</em></p>";
  }

  return `<p>${escapeHtml(value).replaceAll("\n", "<br />")}</p>`;
}

function buildEvidenceListHtml(
  ids: string[],
  evidenceById: Map<string, ReportExportEvidenceRow>,
) {
  if (ids.length === 0) {
    return "<p><em>No evidence selected.</em></p>";
  }

  const items = ids
    .map((id) => {
      const row = evidenceById.get(id);

      if (!row) {
        return `<li>${escapeHtml(id)} (not in current filtered evidence list)</li>`;
      }

      return `<li>${escapeHtml(row.title)} (${escapeHtml(row.id)})</li>`;
    })
    .join("");

  return `<ul>${items}</ul>`;
}

function formatSingleEvidenceReferenceHtml(
  id: string,
  evidenceById: Map<string, ReportExportEvidenceRow>,
) {
  if (!id) {
    return "Not selected";
  }

  const row = evidenceById.get(id);

  if (!row) {
    return `${escapeHtml(id)} (not in current filtered evidence list)`;
  }

  return `${escapeHtml(row.title)} (${escapeHtml(row.id)})`;
}

function buildTableHtml(headers: string[], rows: string[][]) {
  if (rows.length === 0) {
    return "<p><em>No rows added yet.</em></p>";
  }

  const thead = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("");
  const tbody = rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${escapeHtml(cell || "-")}</td>`)
          .join("")}</tr>`,
    )
    .join("");

  return `<table border="1" cellspacing="0" cellpadding="8"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`;
}

function formatBulletListHtml(items: string[]) {
  if (items.length === 0) {
    return "<p><em>No items added.</em></p>";
  }

  return `<ul>${items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("")}</ul>`;
}

function buildSubsectionEvidenceHtml(
  title: string,
  ids: string[],
  evidenceById: Map<string, ReportExportEvidenceRow>,
) {
  return `<h4>${escapeHtml(title)}</h4>${buildEvidenceListHtml(ids, evidenceById)}`;
}

export function createReportHtmlExport(input: {
  quarter: QuarterLabel;
  year: number;
  filters: ReportBuilderFilters;
  content: ReportBuilderContent;
  evidenceRows: ReportExportEvidenceRow[];
}) {
  const evidenceById = new Map(
    input.evidenceRows.map((row) => [row.id, row] as const),
  );
  const sectionHtml = (
    title: string,
    bodyHtml: string,
    evidenceIds?: string[],
  ) => `<section>
      <h2>${escapeHtml(title)}</h2>
      ${bodyHtml}
      ${
        evidenceIds
          ? `<h3>Evidence References</h3>${buildEvidenceListHtml(evidenceIds, evidenceById)}`
          : ""
      }
    </section>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(REPORT_TITLE)} ${escapeHtml(input.quarter)} ${escapeHtml(String(input.year))} | CROSS</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 24px; line-height: 1.5; color: #1f1b16; }
      h1, h2, h3 { margin: 0 0 12px; }
      section { margin-top: 24px; padding-top: 14px; border-top: 1px solid #d8d1c4; }
      .meta { background: #f4f0e8; padding: 14px; border-radius: 8px; }
      ul { margin: 8px 0 0; }
      em { color: #675b4f; }
      table { width: 100%; border-collapse: collapse; }
      th, td { vertical-align: top; }

      @media print {
        @page { margin: 0.8in; }
        body { padding: 0; background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .meta { border: 1px solid #d8d1c4; border-radius: 6px; }
        h1, h2, h3, h4 { page-break-after: avoid; }
        section { page-break-inside: avoid; break-inside: avoid-page; }
      }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(REPORT_TITLE)}</h1>
    <div class="meta">
      <p><strong>Country:</strong> ${escapeHtml(input.content.country || REPORT_COUNTRY)}</p>
      <p><strong>Quarter:</strong> ${escapeHtml(input.quarter)} ${escapeHtml(String(input.year))}</p>
      <p><strong>Date Range:</strong> ${escapeHtml(input.filters.startDate)} to ${escapeHtml(input.filters.endDate)}</p>
      <p><strong>Partner Filters:</strong> ${escapeHtml(input.filters.partnerIds.join(", ") || "All")}</p>
      <p><strong>Theme Filters:</strong> ${escapeHtml(input.filters.themeIds.join(", ") || "All")}</p>
    </div>
    ${sectionHtml(
      "1. Country Summary",
      `<h3>External Context</h3>${formatMultilineHtml(input.content.section1.externalContext)}
       <h3>Internal Context</h3>${formatMultilineHtml(input.content.section1.internalContext)}`,
      input.content.section1.evidenceIds,
    )}
    ${sectionHtml(
      "2. Tracking Indicators",
      buildTableHtml(
        ["Activity / Indicator", "Result (#)", "Notes"],
        input.content.section2.rows.map((row) => [
          row.activityIndicatorLabel,
          row.result,
          row.notes,
        ]),
      ) +
        input.content.section2.rows
          .map((row, index) =>
            buildSubsectionEvidenceHtml(
              `Indicator ${index + 1}: ${row.activityIndicatorLabel || "Untitled"} Evidence Attachments`,
              row.evidenceIds,
              evidenceById,
            ),
          )
          .join("") +
        (input.content.section2.evidenceIds.length > 0
          ? buildSubsectionEvidenceHtml(
              "General Section Evidence References",
              input.content.section2.evidenceIds,
              evidenceById,
            )
          : ""),
    )}
    ${sectionHtml(
      "3. Special Projects",
      buildTableHtml(
        ["Project Title", "Status", "Report Link", "Notes"],
        input.content.section3.rows.map((row) => [
          row.projectTitle,
          row.status,
          row.reportLink,
          row.notes,
        ]),
      ),
      input.content.section3.evidenceIds,
    )}
    ${sectionHtml(
      "4. Volunteers",
      `<h3>Completed Mandates Table</h3>${buildTableHtml(
        ["Volunteer Name", "Quarter Completed", "Final Report Submitted", "Final Report Link"],
        input.content.section4.completedMandates.map((row) => [
          row.volunteerName,
          row.quarterCompleted,
          row.finalReportSubmitted ? "Y" : "N",
          row.finalReportLink,
        ]),
      )}
       <h3>Volunteer Narrative Blocks</h3>${
         input.content.section4.volunteerNarratives.length > 0
           ? input.content.section4.volunteerNarratives
               .map(
                 (row, index) =>
                   `<h4>${escapeHtml(row.volunteerName || `Volunteer Narrative ${index + 1}`)}</h4>
                    ${formatMultilineHtml(row.keyAchievements)}
                    ${buildSubsectionEvidenceHtml(
                      `${row.volunteerName || `Volunteer Narrative ${index + 1}`} Evidence References`,
                      row.evidenceIds,
                      evidenceById,
                    )}`,
               )
               .join("")
           : "<p><em>No volunteer narratives added yet.</em></p>"
       }
       ${
         input.content.section4.evidenceIds.length > 0
           ? buildSubsectionEvidenceHtml(
               "General Section Evidence References",
               input.content.section4.evidenceIds,
               evidenceById,
             )
           : ""
       }`,
    )}
    ${sectionHtml(
      "5. Actions linked to thematics",
      input.content.section5.cards
        .map(
          (card) =>
            `<h3>${escapeHtml(card.title)}</h3>${formatMultilineHtml(card.narrative)}
             ${buildSubsectionEvidenceHtml(
               `${card.title} Evidence References`,
               card.evidenceIds,
               evidenceById,
             )}`,
        )
        .join("") +
        (input.content.section5.evidenceIds.length > 0
          ? buildSubsectionEvidenceHtml(
              "General Section Evidence References",
              input.content.section5.evidenceIds,
              evidenceById,
            )
          : ""),
    )}
    ${sectionHtml(
      "6. Success Story",
      `<p><strong>Title:</strong> ${escapeHtml(input.content.section6.primaryStory.title || "Not provided")}</p>
       ${formatMultilineHtml(input.content.section6.primaryStory.narrative)}
       <p><strong>Photo Evidence:</strong> ${formatSingleEvidenceReferenceHtml(
         input.content.section6.primaryStory.photoEvidenceId,
         evidenceById,
       )}</p>
       <p><strong>Photo Caption:</strong> ${escapeHtml(input.content.section6.primaryStory.photoCaption || "Not provided")}</p>
       <p><strong>Second Story Enabled:</strong> ${input.content.section6.secondStoryEnabled ? "Yes" : "No"}</p>
       ${
         input.content.section6.secondStoryEnabled
           ? `<h3>Second Story Title</h3><p>${escapeHtml(input.content.section6.secondStory.title || "Not provided")}</p>
              <h3>Second Story Narrative</h3>${formatMultilineHtml(input.content.section6.secondStory.narrative)}
              <p><strong>Second Story Photo Evidence:</strong> ${formatSingleEvidenceReferenceHtml(
                input.content.section6.secondStory.photoEvidenceId,
                evidenceById,
              )}</p>
              <p><strong>Second Story Photo Caption:</strong> ${escapeHtml(
                input.content.section6.secondStory.photoCaption || "Not provided",
              )}</p>`
           : ""
       }`,
    )}
    ${sectionHtml(
      "7. Outcome Based Schedule update",
      `<p><strong>OBS Updated:</strong> ${input.content.section7.obsUpdated ? "Yes" : "No"}</p>
       <p><strong>Reference Link:</strong> ${escapeHtml(input.content.section7.obsLink || "Not provided")}</p>`,
    )}
    ${sectionHtml(
      "8. Challenges and mitigations",
      `${buildTableHtml(
        ["Challenge", "Mitigation"],
        input.content.section8.pairs.map((pair) => [pair.challenge, pair.mitigation]),
      )}
       <h3>Recommendations / Lessons</h3>${formatBulletListHtml(
         input.content.section8.recommendations,
       )}`,
      input.content.section8.evidenceIds,
    )}
    ${sectionHtml(
      "9. Updates and next steps",
      `<h3>Update on Last Quarter Priorities</h3>${formatBulletListHtml(
        input.content.section9.lastQuarterUpdates,
      )}
       <h3>Next Quarter Priorities</h3>${formatBulletListHtml(
         input.content.section9.nextQuarterPriorities,
       )}`,
      input.content.section9.evidenceIds,
    )}
  </body>
</html>`;
}
