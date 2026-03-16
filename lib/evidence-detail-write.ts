import type { QuarterLabel } from "@/lib/supabase/types";
import { isQuarterLabel } from "@/lib/evidence-write";

export type EvidenceDetailUpdateBody = {
  title: string;
  keywords: string | null;
  notes: string | null;
  partnerId: string;
  themeId: string;
  locationId: string | null;
  programTypeId: string | null;
  eventDate: string;
  quarter: QuarterLabel;
  year: number;
  verified: boolean;
  verificationNote: string | null;
  reportSectionIds: string[];
  existingVerifiedAt: string | null;
};

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function toNullableString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toRequiredTrimmedString(value: unknown) {
  if (!isString(value)) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseEvidenceDetailUpdateBody(
  payload: unknown,
): EvidenceDetailUpdateBody | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const title = toRequiredTrimmedString(record.title);
  const partnerId = toRequiredTrimmedString(record.partnerId);
  const themeId = toRequiredTrimmedString(record.themeId);
  const eventDate = toRequiredTrimmedString(record.eventDate);
  const quarter = record.quarter;
  const reportSectionIds = record.reportSectionIds;

  if (
    !title ||
    !partnerId ||
    !themeId ||
    !eventDate ||
    !isQuarterLabel(quarter) ||
    typeof record.year !== "number" ||
    !Number.isInteger(record.year) ||
    typeof record.verified !== "boolean" ||
    !Array.isArray(reportSectionIds)
  ) {
    return null;
  }

  return {
    title,
    keywords: toNullableString(record.keywords),
    notes: toNullableString(record.notes),
    partnerId,
    themeId,
    locationId: toNullableString(record.locationId),
    programTypeId: toNullableString(record.programTypeId),
    eventDate,
    quarter,
    year: record.year,
    verified: record.verified,
    verificationNote: toNullableString(record.verificationNote),
    reportSectionIds: reportSectionIds
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
    existingVerifiedAt: toNullableString(record.existingVerifiedAt),
  };
}
