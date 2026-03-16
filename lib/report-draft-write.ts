import { isQuarterLabel } from "@/lib/evidence-write";
import {
  parseReportContentJson,
  parseReportFiltersJson,
  validateReportContent,
  validateReportFilters,
} from "@/lib/reports";
import type { Json, QuarterLabel } from "@/lib/supabase/types";

export type ReportDraftWriteBody = {
  quarter: QuarterLabel;
  year: number;
  filtersJson: Json;
  contentJson: Json;
};

export function validateReportDraftWriteBody(
  payload: unknown,
): { data: ReportDraftWriteBody } | { error: string } {
  if (!payload || typeof payload !== "object") {
    return { error: "Request payload is invalid for report draft write." };
  }

  const record = payload as Record<string, unknown>;

  if (
    !isQuarterLabel(record.quarter) ||
    typeof record.year !== "number" ||
    !Number.isInteger(record.year)
  ) {
    return { error: "Request payload is invalid for report draft write." };
  }

  const filters = parseReportFiltersJson(
    (record.filtersJson ?? null) as Json,
    record.quarter,
    record.year,
  );
  const filtersError = validateReportFilters(filters);

  if (filtersError) {
    return { error: filtersError };
  }

  const content = parseReportContentJson((record.contentJson ?? null) as Json);
  const contentError = validateReportContent(content);

  if (contentError) {
    return { error: contentError };
  }

  return {
    data: {
      quarter: record.quarter,
      year: record.year,
      filtersJson: filters as Json,
      contentJson: content as Json,
    },
  };
}

export function parseReportDraftWriteBody(
  payload: unknown,
): ReportDraftWriteBody | null {
  const validation = validateReportDraftWriteBody(payload);

  return "error" in validation ? null : validation.data;
}
