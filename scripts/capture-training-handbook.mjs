import fs from "node:fs/promises";
import path from "node:path";
import React from "react";
import { ImageResponse } from "next/og.js";

const h = React.createElement;

const outputDir = path.join(
  process.cwd(),
  "docs",
  "assets",
  "training-handbook",
);

const colors = {
  background: "#f4f0e8",
  card: "rgba(255, 252, 247, 0.96)",
  softCard: "rgba(255, 255, 255, 0.82)",
  border: "rgba(72, 59, 41, 0.16)",
  text: "#1f1b16",
  muted: "#675b4f",
  accent: "#1f5c4d",
  accentSoft: "rgba(31, 92, 77, 0.12)",
  danger: "#8d3d2f",
  dangerSoft: "rgba(141, 61, 47, 0.1)",
};

function pageShell(eyebrow, title, subtitle, children) {
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: colors.background,
        color: colors.text,
        fontFamily: "Segoe UI, Arial, sans-serif",
        padding: 48,
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 18,
          background: colors.card,
          border: `1px solid ${colors.border}`,
          borderRadius: 28,
          padding: 32,
          width: "100%",
          height: "100%",
        },
      },
      h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            borderRadius: 999,
            background: colors.accentSoft,
            border: `1px solid rgba(31, 92, 77, 0.18)`,
            color: colors.accent,
            fontWeight: 700,
            fontSize: 20,
            textTransform: "uppercase",
            letterSpacing: 1.4,
            padding: "10px 16px",
          },
        },
        eyebrow,
      ),
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            gap: 10,
          },
        },
        h(
          "div",
          {
            style: {
              fontSize: 46,
              fontWeight: 800,
              lineHeight: 1,
              letterSpacing: -1.5,
            },
          },
          title,
        ),
        h(
          "div",
          {
            style: {
              fontSize: 22,
              color: colors.muted,
              lineHeight: 1.5,
              maxWidth: "86%",
            },
          },
          subtitle,
        ),
      ),
      children,
    ),
  );
}

function statCard(label, value, tone = "default") {
  const background =
    tone === "positive"
      ? "linear-gradient(180deg, rgba(255,255,255,0.98), rgba(241,250,247,0.96))"
      : colors.softCard;

  return h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: 12,
        border: `1px solid ${colors.border}`,
        borderRadius: 20,
        background,
        padding: 22,
        flex: 1,
        minHeight: 220,
      },
    },
    h(
      "div",
      {
        style: {
          color: colors.muted,
          fontSize: 18,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: 0.7,
        },
      },
      label,
    ),
    h(
      "div",
      {
        style: {
          fontSize: 62,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: -2,
        },
      },
      String(value),
    ),
    h(
      "div",
      {
        style: {
          color: colors.muted,
          fontSize: 20,
          lineHeight: 1.5,
        },
      },
      tone === "positive"
        ? "Evidence already ready for reporting reuse."
        : "Items that should be cleared before final reporting work.",
    ),
  );
}

function fieldBox(label, value) {
  return h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: 8,
        flex: 1,
        minWidth: 0,
      },
    },
    h(
      "div",
      {
        style: {
          fontSize: 18,
          fontWeight: 700,
        },
      },
      label,
    ),
    h(
      "div",
      {
        style: {
          minHeight: 62,
          display: "flex",
          alignItems: "center",
          borderRadius: 16,
          border: `1px solid ${colors.border}`,
          background: "#fffdf8",
          padding: "14px 16px",
          fontSize: 20,
          color: colors.text,
        },
      },
      value,
    ),
  );
}

function table(headers, rows) {
  return h(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        border: `1px solid ${colors.border}`,
        borderRadius: 18,
        overflow: "hidden",
        background: colors.softCard,
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          background: "rgba(31, 92, 77, 0.08)",
          borderBottom: `1px solid ${colors.border}`,
        },
      },
      ...headers.map((header) =>
        h(
          "div",
          {
            key: header,
            style: {
              flex: 1,
              padding: "16px 18px",
              fontSize: 18,
              fontWeight: 700,
            },
          },
          header,
        ),
      ),
    ),
    ...rows.map((row, rowIndex) =>
      h(
        "div",
        {
          key: `row-${rowIndex}`,
          style: {
            display: "flex",
            borderBottom:
              rowIndex === rows.length - 1 ? "none" : `1px solid ${colors.border}`,
          },
        },
        ...row.map((cell, cellIndex) =>
          h(
            "div",
            {
              key: `cell-${rowIndex}-${cellIndex}`,
              style: {
                flex: 1,
                padding: "16px 18px",
                fontSize: 18,
                color: colors.text,
              },
            },
            cell,
          ),
        ),
      ),
    ),
  );
}

function queueCard(title, description, buttonText) {
  return h(
    "div",
    {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 16,
        border: `1px solid ${colors.border}`,
        borderRadius: 18,
        background: colors.softCard,
        padding: "18px 20px",
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 6,
        },
      },
      h(
        "div",
        {
          style: {
            fontSize: 22,
            fontWeight: 700,
          },
        },
        title,
      ),
      h(
        "div",
        {
          style: {
            fontSize: 18,
            color: colors.muted,
          },
        },
        description,
      ),
    ),
    h(
      "div",
      {
        style: {
          minWidth: 180,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          borderRadius: 14,
          border: `1px solid ${colors.border}`,
          background: "#fffdf8",
          padding: "14px 16px",
          fontSize: 18,
          fontWeight: 700,
        },
      },
      buttonText,
    ),
  );
}

function buildSignInImage() {
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        background: colors.background,
        padding: 48,
        color: colors.text,
        fontFamily: "Segoe UI, Arial, sans-serif",
      },
    },
    h(
      "div",
      {
        style: {
          display: "flex",
          width: "100%",
          height: "100%",
          border: `1px solid ${colors.border}`,
          borderRadius: 34,
          overflow: "hidden",
          background: colors.card,
        },
      },
      h(
        "div",
        {
          style: {
            flex: 1.15,
            display: "flex",
            flexDirection: "column",
            gap: 22,
            padding: 40,
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.78), rgba(255,255,255,0.54))",
            borderRight: `1px solid ${colors.border}`,
          },
        },
        h(
          "div",
          {
            style: {
              display: "flex",
              borderRadius: 999,
              background: colors.accentSoft,
              color: colors.accent,
              fontWeight: 700,
              fontSize: 20,
              padding: "10px 16px",
            },
          },
          "CROSS",
        ),
        h(
          "div",
          {
            style: {
              fontSize: 62,
              fontWeight: 800,
              lineHeight: 0.95,
              letterSpacing: -2,
              maxWidth: 700,
            },
          },
          "Centralize evidence and keep reporting organized.",
        ),
        h(
          "div",
          {
            style: {
              fontSize: 24,
              color: colors.muted,
              lineHeight: 1.55,
              maxWidth: 660,
            },
          },
          "CROSS is the single-user workspace for organized stories, evidence verification, and quarterly narratives.",
        ),
        queueCard(
          "Evidence capture",
          "Structured intake forms and required metadata keep evidence organized.",
          "Feature",
        ),
        queueCard(
          "Reporting workflow",
          "Quarterly reporting stays aligned to the approved structure.",
          "Feature",
        ),
      ),
      h(
        "div",
        {
          style: {
            width: 460,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 22,
            padding: 40,
          },
        },
        h(
          "div",
          {
            style: {
              fontSize: 40,
              fontWeight: 800,
            },
          },
          "Sign in",
        ),
        h(
          "div",
          {
            style: {
              fontSize: 20,
              color: colors.muted,
              lineHeight: 1.5,
            },
          },
          "Use your CROSS email and password to access the protected app workspace.",
        ),
        fieldBox("Email", "dirshaye@example.org"),
        fieldBox("Password", "password123"),
        h(
          "div",
          {
            style: {
              minHeight: 62,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              borderRadius: 16,
              background: colors.accent,
              color: "#ffffff",
              fontSize: 22,
              fontWeight: 700,
            },
          },
          "Sign in",
        ),
      ),
    ),
  );
}

function buildHomeImage() {
  return pageShell(
    "Home",
    "Reporting readiness dashboard",
    "Start here each day. The dashboard shows what needs attention first and links you to the next action.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexWrap: "wrap",
          gap: 18,
        },
      },
      statCard("Unverified backlog", 6),
      statCard("Missing keywords", 4),
      statCard("Missing report mapping", 3),
      statCard("Verified evidence ready", 28, "positive"),
    ),
  );
}

function buildUploadImage() {
  return pageShell(
    "Upload",
    "Upload Evidence",
    "Save a file or a note, then add the core details that make it easy to find later.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexWrap: "wrap",
          gap: 18,
        },
      },
      fieldBox("Title", "Youth training photo set"),
      fieldBox("Event Date", "2026-08-14"),
      fieldBox("Partner", "Partner A"),
      fieldBox("Theme", "Education"),
      fieldBox("Evidence Type", "Photo"),
      fieldBox("Keywords", "training, youth, workshop"),
    ),
  );
}

function buildLibraryImage() {
  return pageShell(
    "Library",
    "Evidence Library",
    "Search, filter, and review evidence. Verified items appear first by default.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 18,
        },
      },
      h(
        "div",
        {
          style: {
            display: "flex",
            gap: 16,
            flexWrap: "wrap",
            color: colors.muted,
            fontSize: 18,
          },
        },
        h("div", null, "Showing page 1 of 1"),
        h("div", null, "3 total item(s)"),
        h("div", null, "2 verified on this page"),
        h("div", null, "1 needs keywords"),
      ),
      table(
        ["Title", "Partner", "Theme", "Quarter", "Type", "Verified"],
        [
          [
            "Youth training photo set",
            "Partner A",
            "Education",
            "Q2 2026",
            "PHOTO",
            "Verified",
          ],
          [
            "Community feedback note",
            "Partner B",
            "Advocacy",
            "Q2 2026",
            "NOTE",
            "Unverified",
          ],
          [
            "Volunteer final report",
            "Partner A",
            "Human Rights",
            "Q2 2026",
            "PDF",
            "Verified",
          ],
        ],
      ),
    ),
  );
}

function buildVerificationImage() {
  return pageShell(
    "Verification",
    "Verification Queue",
    "Review unverified evidence and mark it ready when the details are complete and correct.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 16,
        },
      },
      queueCard("Community feedback note", "Awaiting verification", "Mark verified"),
      queueCard("Field visit summary", "Awaiting verification", "Mark verified"),
      queueCard("Partner attendance sheet", "Awaiting verification", "Mark verified"),
    ),
  );
}

function buildReportImage() {
  return pageShell(
    "Reports",
    "Quarterly Report Draft",
    "Complete each section, attach supporting evidence, then save and export the draft.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 18,
        },
      },
      h(
        "div",
        {
          style: {
            display: "flex",
            gap: 18,
            color: colors.muted,
            fontSize: 18,
            border: `1px solid ${colors.border}`,
            borderRadius: 18,
            background: colors.softCard,
            padding: 18,
          },
        },
        h("div", null, "Quarter: Q2 2026"),
        h("div", null, "Evidence in scope: 28"),
        h("div", null, "Evidence used: 9"),
      ),
      queueCard(
        "1. Country Summary",
        "Add narrative text and attach the best supporting evidence for this section.",
        "Edit section",
      ),
      queueCard(
        "2. Tracking Indicators",
        "Add structured rows and link supporting evidence.",
        "Edit section",
      ),
      queueCard(
        "3. Special Projects",
        "Capture project updates and attach supporting files or notes.",
        "Edit section",
      ),
      queueCard(
        "4. Volunteers",
        "Add volunteer tables, narratives, and linked evidence.",
        "Edit section",
      ),
    ),
  );
}

function buildSettingsImage() {
  return pageShell(
    "Settings",
    "Taxonomy Settings",
    "Maintain the lists used across the app, such as partners, themes, and report sections.",
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          gap: 16,
        },
      },
      queueCard("Partners", "Partner A", "Active"),
      queueCard("Themes", "Education", "Active"),
      queueCard("Report Sections", "Tracking Indicators", "Active"),
    ),
  );
}

async function saveImage(filename, element, size = { width: 1600, height: 980 }) {
  const image = new ImageResponse(element, size);
  const arrayBuffer = await image.arrayBuffer();
  await fs.writeFile(path.join(outputDir, filename), Buffer.from(arrayBuffer));
}

async function main() {
  await fs.mkdir(outputDir, { recursive: true });

  await saveImage("signin.png", buildSignInImage(), {
    width: 1600,
    height: 1000,
  });
  await saveImage("home-dashboard.png", buildHomeImage());
  await saveImage("upload-page.png", buildUploadImage());
  await saveImage("library-page.png", buildLibraryImage(), {
    width: 1600,
    height: 1080,
  });
  await saveImage("verification-page.png", buildVerificationImage());
  await saveImage("report-page.png", buildReportImage(), {
    width: 1600,
    height: 1100,
  });
  await saveImage("settings-page.png", buildSettingsImage());
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
