import type {
  DatabaseEvidenceType,
  QuarterLabel,
} from "@/lib/supabase/types";

export const EVIDENCE_BUCKET = "evidence";

export const EVIDENCE_TYPE_OPTIONS: Array<{
  value: DatabaseEvidenceType;
  label: string;
  accept: string;
  requiresFile: boolean;
}> = [
  {
    value: "photo",
    label: "Photo",
    accept: "image/*,.heic,.heif",
    requiresFile: true,
  },
  {
    value: "pdf",
    label: "PDF",
    accept: ".pdf,application/pdf",
    requiresFile: true,
  },
  {
    value: "docx",
    label: "Word (.docx)",
    accept:
      ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    requiresFile: true,
  },
  {
    value: "xlsx",
    label: "Excel (.xlsx)",
    accept:
      ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    requiresFile: true,
  },
  {
    value: "note",
    label: "Note (no file)",
    accept: "",
    requiresFile: false,
  },
] as const;

export function deriveQuarterAndYear(eventDate: string): {
  quarter: QuarterLabel;
  year: number;
} {
  const [yearText, monthText] = eventDate.split("-");
  const calendarYear = Number(yearText);
  const month = Number(monthText);

  if (!calendarYear || !month || month < 1 || month > 12) {
    throw new Error("Event date must be a valid calendar date.");
  }

  if (month >= 4 && month <= 6) {
    return { quarter: "Q1", year: calendarYear };
  }

  if (month >= 7 && month <= 9) {
    return { quarter: "Q2", year: calendarYear };
  }

  if (month >= 10 && month <= 12) {
    return { quarter: "Q3", year: calendarYear };
  }

  return { quarter: "Q4", year: calendarYear - 1 };
}

export function slugifyPartnerName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-") || "partner";
}

export function sanitizeFileName(fileName: string) {
  const trimmed = fileName.trim();

  return (
    trimmed
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "") || "file"
  );
}

export function buildEvidenceStoragePath(input: {
  evidenceId: string;
  year: number;
  quarter: QuarterLabel;
  partnerName: string;
  fileName: string;
}) {
  const partnerSlug = slugifyPartnerName(input.partnerName);
  const safeFileName = sanitizeFileName(input.fileName);

  return `evidence/${input.year}/${input.quarter}/${partnerSlug}/${input.evidenceId}/${safeFileName}`;
}

export function validateFileForEvidenceType(
  file: File | null,
  evidenceType: DatabaseEvidenceType,
) {
  if (evidenceType === "note") {
    return null;
  }

  if (!file) {
    return "A file is required for this evidence type.";
  }

  const name = file.name.toLowerCase();
  const mimeType = file.type.toLowerCase();

  if (evidenceType === "photo") {
    if (mimeType.startsWith("image/")) {
      return null;
    }

    if (/\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(name)) {
      return null;
    }

    return "Select an image file for Photo evidence.";
  }

  if (evidenceType === "pdf") {
    if (mimeType === "application/pdf" || name.endsWith(".pdf")) {
      return null;
    }

    return "Select a PDF file for PDF evidence.";
  }

  if (evidenceType === "docx") {
    if (
      mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      name.endsWith(".docx")
    ) {
      return null;
    }

    return "Select a .docx file for Word evidence.";
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    name.endsWith(".xlsx")
  ) {
    return null;
  }

  return "Select a .xlsx file for Excel evidence.";
}
