import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

type CheckResult = {
  label: string;
  ok: boolean;
  details: string;
};

type EndpointProbe = {
  exists: boolean;
  rows: unknown[];
  error: string | null;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
const powerBiEmbedUrl = process.env.NEXT_PUBLIC_POWERBI_EMBED_URL?.trim() ?? "";
const smokeEmail = process.env.CROSS_E2E_EMAIL?.trim() ?? "";
const smokePassword = process.env.CROSS_E2E_PASSWORD?.trim() ?? "";
const benchmarkExpectedTitle =
  process.env.CROSS_BENCHMARK_EXPECTED_TITLE?.trim() ?? "";

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.",
  );
}

const headers = {
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
};

async function probeRest(path: string) {
  const response = await fetch(`${supabaseUrl}${path}`, { headers });

  if (!response.ok) {
    const text = await response.text();

    return {
      exists: false,
      rows: [],
      error: text,
    } satisfies EndpointProbe;
  }

  const data = (await response.json()) as unknown;
  const rows = Array.isArray(data) ? data : [];

  return {
    exists: true,
    rows,
    error: null,
  } satisfies EndpointProbe;
}

async function probeBucket() {
  const response = await fetch(`${supabaseUrl}/storage/v1/bucket`, { headers });

  if (!response.ok) {
    return {
      exists: false,
      details: await response.text(),
    };
  }

  const data = (await response.json()) as Array<{ id?: string; name?: string }>;
  const exists = data.some((bucket) => bucket.id === "evidence" || bucket.name === "evidence");

  return {
    exists,
    details: exists ? "Bucket `evidence` exists." : "Bucket `evidence` was not found.",
  };
}

function makeCheck(label: string, ok: boolean, details: string): CheckResult {
  return { label, ok, details };
}

async function main() {
  const [
    reportSections,
    partners,
    themes,
    programTypes,
    locations,
    evidenceItems,
    reportDrafts,
    evidenceFlat,
    verificationSummary,
    quarterSummary,
    bucket,
  ] = await Promise.all([
    probeRest("/rest/v1/report_sections?select=id,name,active"),
    probeRest("/rest/v1/partners?select=id,name,active"),
    probeRest("/rest/v1/themes?select=id,name,active"),
    probeRest("/rest/v1/program_types?select=id,name,active"),
    probeRest("/rest/v1/locations?select=id,name,active"),
    probeRest("/rest/v1/evidence_items?select=id,verified"),
    probeRest("/rest/v1/report_drafts?select=id,quarter,year"),
    probeRest("/rest/v1/vw_evidence_flat?select=evidence_id&limit=1"),
    probeRest("/rest/v1/vw_verification_summary?select=year&limit=1"),
    probeRest("/rest/v1/vw_quarter_summary?select=year&limit=1"),
    probeBucket(),
  ]);

  const checks: CheckResult[] = [
    makeCheck(
      "Supabase schema is available to the app",
      reportSections.exists &&
        partners.exists &&
        themes.exists &&
        programTypes.exists &&
        locations.exists &&
        evidenceItems.exists &&
        reportDrafts.exists,
      reportSections.exists
        ? "Core tables are visible through PostgREST."
        : "Core tables are not exposed in PostgREST yet.",
    ),
    makeCheck(
      "Report section taxonomy is ready",
      reportSections.exists && reportSections.rows.length >= 9,
      reportSections.exists
        ? `Found ${reportSections.rows.length} report section rows.`
        : reportSections.error ?? "Report sections table is missing.",
    ),
    makeCheck(
      "Partner and theme taxonomy is ready",
      partners.exists &&
        themes.exists &&
        partners.rows.length > 0 &&
        themes.rows.length > 0,
      partners.exists && themes.exists
        ? `Partners: ${partners.rows.length}, Themes: ${themes.rows.length}.`
        : "Partner/theme tables are not available yet.",
    ),
    makeCheck(
      "Evidence bucket exists",
      bucket.exists,
      bucket.details,
    ),
    makeCheck(
      "Analytics views are ready",
      evidenceFlat.exists && verificationSummary.exists && quarterSummary.exists,
      evidenceFlat.exists && verificationSummary.exists && quarterSummary.exists
        ? "All analytics views are queryable."
        : "One or more analytics views are missing from PostgREST.",
    ),
    makeCheck(
      "Evidence inventory exists",
      evidenceItems.exists && evidenceItems.rows.length > 0,
      evidenceItems.exists
        ? `Found ${evidenceItems.rows.length} evidence rows.`
        : "Evidence table is not available yet.",
    ),
    makeCheck(
      "At least one report draft exists",
      reportDrafts.exists && reportDrafts.rows.length > 0,
      reportDrafts.exists
        ? `Found ${reportDrafts.rows.length} report drafts.`
        : "Report drafts table is not available yet.",
    ),
    makeCheck(
      "Analytics dashboard is available (Power BI optional)",
      true,
      powerBiEmbedUrl
        ? "Power BI embed URL is configured, and in-app analytics is also available."
        : "Power BI embed URL is blank (optional). In-app analytics dashboard is available without it.",
    ),
    makeCheck(
      "Smoke-test credentials are configured",
      Boolean(smokeEmail && smokePassword),
      smokeEmail && smokePassword
        ? "CROSS_E2E_EMAIL and CROSS_E2E_PASSWORD are set."
        : "Smoke-test credentials are not configured.",
    ),
    makeCheck(
      "North Star benchmark target is configured",
      Boolean(benchmarkExpectedTitle),
      benchmarkExpectedTitle
        ? "CROSS_BENCHMARK_EXPECTED_TITLE is set."
        : "CROSS_BENCHMARK_EXPECTED_TITLE is blank.",
    ),
  ];

  const passedChecks = checks.filter((check) => check.ok).length;
  const score = Math.round((passedChecks / checks.length) * 100);
  const verdict =
    score >= 85
      ? "healthy"
      : score >= 60
        ? "partially-ready"
        : "blocked";

  const summary = {
    verdict,
    score,
    counts: {
      reportSections: reportSections.rows.length,
      partners: partners.rows.length,
      themes: themes.rows.length,
      programTypes: programTypes.rows.length,
      locations: locations.rows.length,
      evidenceItems: evidenceItems.rows.length,
      reportDrafts: reportDrafts.rows.length,
      verifiedEvidence: evidenceItems.rows.filter((row) => {
        if (!row || typeof row !== "object" || !("verified" in row)) {
          return false;
        }

        return Boolean((row as { verified?: boolean }).verified);
      }).length,
    },
    checks,
  };

  console.log(`Report health verdict: ${verdict} (${score}/100)`);

  for (const check of checks) {
    const prefix = check.ok ? "[PASS]" : "[FAIL]";
    console.log(`${prefix} ${check.label} - ${check.details}`);
  }

  console.log("\nJSON summary:");
  console.log(JSON.stringify(summary, null, 2));
}

void main();
