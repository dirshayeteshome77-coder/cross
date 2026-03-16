import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

import { createClient } from "@supabase/supabase-js";
import {
  createDefaultReportFilters,
  createEmptyReportContent,
  getCurrentReportingQuarterAndYear,
  getQuarterDateRange,
  getUpcomingReportingQuarterAndYear,
} from "../lib/reports";
import type { Database, QuarterLabel } from "../lib/supabase/types";

type TaxonomyRow = {
  id: string;
  name: string;
  active: boolean;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
const smokeEmail = process.env.CROSS_E2E_EMAIL?.trim() ?? "";
const smokePassword = process.env.CROSS_E2E_PASSWORD?.trim() ?? "";
const benchmarkTitle =
  process.env.CROSS_BENCHMARK_EXPECTED_TITLE?.trim() ||
  "CROSS North Star Benchmark Evidence";
const benchmarkQuery =
  process.env.CROSS_BENCHMARK_QUERY?.trim() || benchmarkTitle;
const benchmarkPartnerLabel =
  process.env.CROSS_BENCHMARK_PARTNER_LABEL?.trim() || "ACSO";
const benchmarkThemeLabel =
  process.env.CROSS_BENCHMARK_THEME_LABEL?.trim() || "Advocacy";

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.",
  );
}

if (!smokeEmail || !smokePassword) {
  throw new Error(
    "Missing CROSS_E2E_EMAIL or CROSS_E2E_PASSWORD in .env.local.",
  );
}

const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

function buildBenchmarkEventDate(input: { quarter: QuarterLabel; year: number }) {
  const range = getQuarterDateRange(input.quarter, input.year);

  if (input.quarter === "Q4") {
    return `${input.year + 1}-03-15`;
  }

  return range.startDate;
}

async function ensureSmokeUser() {
  const listResult = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (listResult.error) {
    throw new Error(listResult.error.message);
  }

  const existingUser = listResult.data.users.find(
    (user) => user.email?.toLowerCase() === smokeEmail.toLowerCase(),
  );

  if (existingUser) {
    const updateResult = await supabase.auth.admin.updateUserById(existingUser.id, {
      password: smokePassword,
      email_confirm: true,
    });

    if (updateResult.error) {
      throw new Error(updateResult.error.message);
    }

    return {
      userId: existingUser.id,
      created: false,
    };
  }

  const createResult = await supabase.auth.admin.createUser({
    email: smokeEmail,
    password: smokePassword,
    email_confirm: true,
  });

  if (createResult.error || !createResult.data.user) {
    throw new Error(createResult.error?.message ?? "Smoke user could not be created.");
  }

  return {
    userId: createResult.data.user.id,
    created: true,
  };
}

async function loadActiveTaxonomy(table: "partners" | "themes") {
  const result = await supabase
    .from(table)
    .select("id, name, active")
    .eq("active", true)
    .order("name");

  if (result.error) {
    throw new Error(result.error.message);
  }

  return (result.data ?? []) as TaxonomyRow[];
}

async function ensureBenchmarkEvidence(input: {
  partnerId: string;
  partnerLabel: string;
  themeId: string;
  themeLabel: string;
}) {
  const existingResult = await supabase
    .from("evidence_items")
    .select("id, quarter, year")
    .eq("title", benchmarkTitle)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingResult.error) {
    throw new Error(existingResult.error.message);
  }

  const currentCycle = getCurrentReportingQuarterAndYear();

  if (existingResult.data) {
    return {
      evidenceId: existingResult.data.id,
      created: false,
      quarter: existingResult.data.quarter,
      year: existingResult.data.year,
    };
  }

  const reportSectionsResult = await supabase
    .from("report_sections")
    .select("id, name")
    .eq("name", "Tracking Indicators")
    .limit(1)
    .maybeSingle();

  if (reportSectionsResult.error) {
    throw new Error(reportSectionsResult.error.message);
  }

  const insertResult = await supabase
    .from("evidence_items")
    .insert({
      title: benchmarkTitle,
      keywords: `benchmark, smoke, verified, ${input.partnerLabel}, ${input.themeLabel}`,
      notes:
        "Provisioned by CROSS to validate evidence retrieval, verification visibility, and report readiness.",
      partner_id: input.partnerId,
      theme_id: input.themeId,
      location_id: null,
      program_type_id: null,
      evidence_type: "note",
      event_date: buildBenchmarkEventDate(currentCycle),
      quarter: currentCycle.quarter,
      year: currentCycle.year,
      verified: true,
      verified_at: new Date().toISOString(),
      verification_note: "Provisioned benchmark evidence for automated readiness checks.",
      storage_bucket: null,
      storage_path: null,
      original_filename: null,
      file_mime_type: null,
      file_size: null,
      file_hash: null,
    })
    .select("id, quarter, year")
    .single();

  if (insertResult.error) {
    throw new Error(insertResult.error.message);
  }

  const reportSectionId = reportSectionsResult.data?.id;

  if (reportSectionId) {
    const mappingResult = await supabase
      .from("evidence_item_report_sections")
      .upsert(
        {
          evidence_item_id: insertResult.data.id,
          report_section_id: reportSectionId,
        },
        {
          onConflict: "evidence_item_id,report_section_id",
          ignoreDuplicates: true,
        },
      );

    if (mappingResult.error) {
      throw new Error(mappingResult.error.message);
    }
  }

  return {
    evidenceId: insertResult.data.id,
    created: true,
    quarter: insertResult.data.quarter,
    year: insertResult.data.year,
  };
}

async function ensureUpcomingDraft() {
  const upcomingCycle = getUpcomingReportingQuarterAndYear();
  const existingResult = await supabase
    .from("report_drafts")
    .select("id, quarter, year")
    .eq("quarter", upcomingCycle.quarter)
    .eq("year", upcomingCycle.year)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingResult.error) {
    throw new Error(existingResult.error.message);
  }

  if (existingResult.data) {
    return {
      draftId: existingResult.data.id,
      created: false,
      quarter: existingResult.data.quarter,
      year: existingResult.data.year,
    };
  }

  const insertResult = await supabase
    .from("report_drafts")
    .insert({
      quarter: upcomingCycle.quarter,
      year: upcomingCycle.year,
      filters_json: createDefaultReportFilters(
        upcomingCycle.quarter,
        upcomingCycle.year,
      ),
      content_json: createEmptyReportContent(),
    })
    .select("id, quarter, year")
    .single();

  if (insertResult.error) {
    throw new Error(insertResult.error.message);
  }

  return {
    draftId: insertResult.data.id,
    created: true,
    quarter: insertResult.data.quarter,
    year: insertResult.data.year,
  };
}

async function main() {
  const [partners, themes, smokeUser] = await Promise.all([
    loadActiveTaxonomy("partners"),
    loadActiveTaxonomy("themes"),
    ensureSmokeUser(),
  ]);

  const selectedPartner =
    partners.find((partner) => partner.name === benchmarkPartnerLabel) ?? partners[0];
  const selectedTheme =
    themes.find((theme) => theme.name === benchmarkThemeLabel) ?? themes[0];

  if (!selectedPartner || !selectedTheme) {
    throw new Error(
      "At least one active partner and one active theme are required before provisioning readiness data.",
    );
  }

  const [benchmarkEvidence, upcomingDraft] = await Promise.all([
    ensureBenchmarkEvidence({
      partnerId: selectedPartner.id,
      partnerLabel: selectedPartner.name,
      themeId: selectedTheme.id,
      themeLabel: selectedTheme.name,
    }),
    ensureUpcomingDraft(),
  ]);

  console.log("CROSS report readiness provisioned");
  console.log(
    JSON.stringify(
      {
        smokeUser,
        benchmarkEvidence: {
          ...benchmarkEvidence,
          title: benchmarkTitle,
          query: benchmarkQuery,
          partnerLabel: selectedPartner.name,
          themeLabel: selectedTheme.name,
        },
        upcomingDraft,
      },
      null,
      2,
    ),
  );
}

void main().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Unexpected failure while provisioning report readiness.",
  );
  process.exitCode = 1;
});
