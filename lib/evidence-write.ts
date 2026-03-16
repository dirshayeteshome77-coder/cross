import type {
  DatabaseEvidenceType,
  EvidenceItemInsertPayload,
  QuarterLabel,
} from "@/lib/supabase/types";

export type EvidenceCreateRequestBody = {
  id: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  partnerId: string;
  themeId: string;
  locationId: string | null;
  programTypeId: string | null;
  evidenceType: DatabaseEvidenceType;
  eventDate: string;
  quarter: QuarterLabel;
  year: number;
  storageBucket: string | null;
  storagePath: string | null;
  originalFilename: string | null;
  fileMimeType: string | null;
  fileSize: number | null;
};

export function isQuarterLabel(value: unknown): value is QuarterLabel {
  return value === "Q1" || value === "Q2" || value === "Q3" || value === "Q4";
}

export function isEvidenceType(value: unknown): value is DatabaseEvidenceType {
  return (
    value === "photo" ||
    value === "pdf" ||
    value === "docx" ||
    value === "xlsx" ||
    value === "note"
  );
}

export function toNullableString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseEvidenceCreateBody(
  payload: unknown,
): EvidenceCreateRequestBody | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;

  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.partnerId !== "string" ||
    typeof record.themeId !== "string" ||
    !isEvidenceType(record.evidenceType) ||
    typeof record.eventDate !== "string" ||
    !isQuarterLabel(record.quarter) ||
    typeof record.year !== "number" ||
    !Number.isInteger(record.year)
  ) {
    return null;
  }

  const id = record.id.trim();
  const title = record.title.trim();
  const partnerId = record.partnerId.trim();
  const themeId = record.themeId.trim();
  const eventDate = record.eventDate.trim();

  if (!id || !title || !partnerId || !themeId || !eventDate) {
    return null;
  }

  const fileSizeValue =
    record.fileSize === null || record.fileSize === undefined
      ? null
      : typeof record.fileSize === "number" && Number.isFinite(record.fileSize)
        ? record.fileSize
        : null;

  return {
    id,
    title,
    keywords: toNullableString(record.keywords),
    notes: toNullableString(record.notes),
    partnerId,
    themeId,
    locationId: toNullableString(record.locationId),
    programTypeId: toNullableString(record.programTypeId),
    evidenceType: record.evidenceType,
    eventDate,
    quarter: record.quarter,
    year: record.year,
    storageBucket: toNullableString(record.storageBucket),
    storagePath: toNullableString(record.storagePath),
    originalFilename: toNullableString(record.originalFilename),
    fileMimeType: toNullableString(record.fileMimeType),
    fileSize: fileSizeValue,
  };
}

export function validateEvidenceStorageConsistency(
  body: EvidenceCreateRequestBody,
) {
  if (body.evidenceType === "note") {
    if (
      body.storageBucket !== null ||
      body.storagePath !== null ||
      body.originalFilename !== null ||
      body.fileMimeType !== null ||
      body.fileSize !== null
    ) {
      return "Note evidence must have null storage metadata.";
    }

    return null;
  }

  if (
    !body.storageBucket ||
    !body.storagePath ||
    !body.originalFilename ||
    !body.fileMimeType ||
    body.fileSize === null
  ) {
    return "File evidence must include storage metadata.";
  }

  return null;
}

export function buildEvidenceInsertPayload(
  body: EvidenceCreateRequestBody,
): EvidenceItemInsertPayload {
  const commonInsert = {
    id: body.id,
    title: body.title,
    keywords: body.keywords,
    notes: body.notes,
    partner_id: body.partnerId,
    theme_id: body.themeId,
    location_id: body.locationId,
    program_type_id: body.programTypeId,
    event_date: body.eventDate,
    quarter: body.quarter,
    year: body.year,
    verified: false,
  };

  if (body.evidenceType === "note") {
    return {
      ...commonInsert,
      evidence_type: "note",
      storage_bucket: null,
      storage_path: null,
      original_filename: null,
      file_mime_type: null,
      file_size: null,
    };
  }

  return {
    ...commonInsert,
    evidence_type: body.evidenceType,
    storage_bucket: body.storageBucket!,
    storage_path: body.storagePath!,
    original_filename: body.originalFilename!,
    file_mime_type: body.fileMimeType!,
    file_size: body.fileSize!,
  };
}
