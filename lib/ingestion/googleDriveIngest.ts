import { createHash, createSign } from "node:crypto";

import {
  DRIVE_IMPORT_BATCH_DELAY_MS,
  DRIVE_IMPORT_BATCH_SIZE,
  PARTNER_MAP,
  REPORT_SECTION_MAP,
  THEME_MAP,
} from "../../config/driveImportMap";
import {
  buildEvidenceStoragePath,
  deriveQuarterAndYear,
  EVIDENCE_BUCKET,
} from "../evidence";
import {
  buildEvidenceInsertPayload,
  type EvidenceCreateRequestBody,
} from "../evidence-write";
import { getSupabaseServerServiceRoleClient } from "../supabase/server";
import type {
  DatabaseEvidenceType,
  EvidenceImportLogInsertPayload,
  EvidenceImportLogStatus,
  QuarterLabel,
  TaxonomyRow,
} from "../supabase/types";

const DRIVE_API_BASE_URL = "https://www.googleapis.com/drive/v3";
const DRIVE_FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const LOOKUP_CHUNK_SIZE = 200;
const IMPORT_VERIFICATION_NOTE = "Imported from Google Drive";

const EXTENSION_TO_EVIDENCE_TYPE: Record<string, DatabaseEvidenceType> = {
  ".doc": "docx",
  ".docx": "docx",
  ".jpeg": "photo",
  ".jpg": "photo",
  ".md": "note",
  ".pdf": "pdf",
  ".png": "photo",
  ".txt": "note",
  ".xls": "xlsx",
  ".xlsx": "xlsx",
};

const EXTENSION_TO_MIME_TYPE: Record<string, string> = {
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".md": "text/markdown",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".txt": "text/plain",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

type GoogleServiceAccountCredentials = {
  client_email?: string;
  private_key?: string;
  token_uri?: string;
};

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
};

type DriveListApiFile = {
  id?: string;
  mimeType?: string;
  name?: string;
  size?: string;
};

type DriveListResponse = {
  files?: DriveListApiFile[];
  nextPageToken?: string;
};

type AccessTokenCache = {
  accessToken: string;
  expiresAtMs: number;
};

type ActiveNamedRow = Pick<TaxonomyRow, "active" | "created_at" | "id" | "name">;

type SkipCode = "duplicate" | "invalid_metadata" | "unsupported_type";

type LogContext = {
  evidenceItemId?: string | null;
  fileHash?: string | null;
  partnerName?: string | null;
  reportSectionName?: string | null;
  sourcePath: string;
  themeName?: string | null;
};

type StructuralCandidate = {
  driveFile: DriveScannedFile;
  evidenceId: string;
  partnerName: string;
  partnerRow: ActiveNamedRow;
  pathMetadata: DrivePathMetadata;
  reportSectionName: string | null;
  reportSectionRow: ActiveNamedRow | null;
  themeName: string;
  themeRow: ActiveNamedRow;
};

type StorageUploadFile = {
  bytes: Uint8Array;
  contentType: string;
  evidenceId: string;
  originalFilename: string;
  partnerName: string;
  quarter: QuarterLabel;
  year: number;
};

export type DriveScannedFile = {
  id: string;
  mimeType: string;
  name: string;
  relativePath: string;
  size: number | null;
};

export type DrivePathMetadata = {
  categoryName: string;
  eventDate: string;
  eventFolderName: string;
  evidenceType: DatabaseEvidenceType;
  fileMimeType: string | null;
  originalFilename: string;
  partnerName: string;
  quarter: QuarterLabel;
  sourcePath: string;
  sourceQuarterFolder: string;
  sourceYearFolder: string;
  title: string;
  year: number;
};

export type EvidenceInsertMetadata = EvidenceCreateRequestBody & {
  fileHash: string | null;
  partnerName: string;
  reportSectionId: string | null;
  reportSectionName: string | null;
  sourceCategoryName: string;
  sourceDriveFileId: string;
  sourcePath: string;
  themeName: string;
  verificationNote: string | null;
};

export type ImportPreviewItem = {
  evidenceType: DatabaseEvidenceType;
  partner: string;
  reportSection: string | null;
  sourcePath: string;
  theme: string;
};

export type ImportIssue = {
  code: SkipCode;
  reason: string;
  sourcePath: string;
};

export type ImportErrorItem = {
  reason: string;
  sourcePath: string;
};

export type DriveIngestionResult = {
  dryRun: boolean;
  errorItems: ImportErrorItem[];
  errors: number;
  imported: number;
  importedItems: ImportPreviewItem[];
  scanned: number;
  skipped: number;
  skippedItems: ImportIssue[];
  skipSummary: {
    duplicate: number;
    invalidMetadata: number;
    unsupportedType: number;
  };
  sqlRecordsCreated: number;
  storageUploaded: number;
  wouldImport: number;
  wouldImportItems: ImportPreviewItem[];
};

export type DriveImportCheckItem = {
  detail: string;
  name: string;
  ok: boolean;
};

export type DriveImportCheckResult = {
  checks: DriveImportCheckItem[];
  ok: boolean;
};

export type ProcessDriveEvidenceOptions = {
  batchDelayMs?: number;
  batchSize?: number;
  dryRun?: boolean;
};

class ImportSkipError extends Error {
  code: SkipCode;

  constructor(code: SkipCode, message: string) {
    super(message);
    this.code = code;
  }
}

let cachedAccessToken: AccessTokenCache | null = null;
let cachedSupabaseClient: ReturnType<typeof getSupabaseServerServiceRoleClient> | null = null;

function getSupabaseClient() {
  if (!cachedSupabaseClient) {
    cachedSupabaseClient = getSupabaseServerServiceRoleClient();
  }

  return cachedSupabaseClient;
}

function readRequiredEnv(name: "GOOGLE_DRIVE_FOLDER_ID" | "GOOGLE_SERVICE_ACCOUNT_JSON") {
  const value = process.env[name]?.trim() ?? "";

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}.`);
  }

  return value;
}

function readOptionalEnv(name: "GOOGLE_DRIVE_DEFAULT_THEME_NAME") {
  const value = process.env[name]?.trim() ?? "";
  return value || null;
}

function wait(durationMs: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function chunkItems<T>(items: T[], chunkSize: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }

  return chunks;
}

function parseDriveFolderId(input: string) {
  const trimmed = input.trim();
  const match = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);

  return match?.[1] ?? trimmed;
}

function parseGoogleServiceAccount(): Required<GoogleServiceAccountCredentials> {
  const raw = readRequiredEnv("GOOGLE_SERVICE_ACCOUNT_JSON");

  let parsed: GoogleServiceAccountCredentials;

  try {
    parsed = JSON.parse(raw) as GoogleServiceAccountCredentials;
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON: ${error.message}`
        : "GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.",
    );
  }

  const clientEmail = parsed.client_email?.trim() ?? "";
  const privateKey = (parsed.private_key ?? "").replace(/\\n/g, "\n").trim();
  const tokenUri = parsed.token_uri?.trim() || GOOGLE_TOKEN_URL;

  if (!clientEmail || !privateKey) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_JSON must include client_email and private_key.",
    );
  }

  return {
    client_email: clientEmail,
    private_key: privateKey,
    token_uri: tokenUri,
  };
}

function base64UrlEncode(value: Buffer | string) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value);

  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function buildJwtAssertion(credentials: Required<GoogleServiceAccountCredentials>) {
  const nowSeconds = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT",
  };

  const payload = {
    aud: credentials.token_uri,
    exp: nowSeconds + 3600,
    iat: nowSeconds,
    iss: credentials.client_email,
    scope: GOOGLE_DRIVE_SCOPE,
  };

  const unsignedToken = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(
    JSON.stringify(payload),
  )}`;

  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();

  return `${unsignedToken}.${base64UrlEncode(signer.sign(credentials.private_key))}`;
}

async function getGoogleAccessToken() {
  if (cachedAccessToken && cachedAccessToken.expiresAtMs > Date.now() + 60_000) {
    return cachedAccessToken.accessToken;
  }

  const credentials = parseGoogleServiceAccount();
  const assertion = buildJwtAssertion(credentials);
  const body = new URLSearchParams({
    assertion,
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
  });

  const response = await fetch(credentials.token_uri, {
    body,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    method: "POST",
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Google OAuth token request failed with status ${response.status}: ${errorText}`,
    );
  }

  const data = (await response.json()) as GoogleTokenResponse;

  if (!data.access_token || !data.expires_in) {
    throw new Error("Google OAuth token response did not include an access token.");
  }

  cachedAccessToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + data.expires_in * 1000,
  };

  return cachedAccessToken.accessToken;
}

async function fetchGoogleJson<T>(url: string) {
  const accessToken = await getGoogleAccessToken();
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Google Drive API request failed with status ${response.status}: ${errorText}`,
    );
  }

  return (await response.json()) as T;
}

async function downloadDriveFileBytes(fileId: string) {
  const accessToken = await getGoogleAccessToken();
  const response = await fetch(
    `${DRIVE_API_BASE_URL}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Google Drive download failed with status ${response.status}: ${errorText}`,
    );
  }

  return new Uint8Array(await response.arrayBuffer());
}

async function listDriveFolderItems(folderId: string) {
  const items: DriveScannedFile[] = [];
  let nextPageToken: string | null = null;

  do {
    const query = new URLSearchParams({
      fields: "nextPageToken,files(id,name,mimeType,size)",
      includeItemsFromAllDrives: "true",
      orderBy: "folder,name",
      pageSize: "1000",
      q: `'${folderId}' in parents and trashed = false`,
      supportsAllDrives: "true",
    });

    if (nextPageToken) {
      query.set("pageToken", nextPageToken);
    }

    const response = await fetchGoogleJson<DriveListResponse>(
      `${DRIVE_API_BASE_URL}/files?${query.toString()}`,
    );

    for (const file of response.files ?? []) {
      if (
        typeof file.id !== "string" ||
        typeof file.name !== "string" ||
        typeof file.mimeType !== "string"
      ) {
        continue;
      }

      const size =
        typeof file.size === "string" && Number.isFinite(Number(file.size))
          ? Number(file.size)
          : null;

      items.push({
        id: file.id,
        mimeType: file.mimeType,
        name: file.name,
        relativePath: file.name,
        size,
      });
    }

    nextPageToken =
      typeof response.nextPageToken === "string" && response.nextPageToken.length > 0
        ? response.nextPageToken
        : null;
  } while (nextPageToken);

  return items;
}

function getFileExtension(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");

  if (dotIndex < 0) {
    return "";
  }

  return fileName.slice(dotIndex).toLowerCase();
}

function stripFileExtension(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");

  if (dotIndex < 0) {
    return fileName;
  }

  return fileName.slice(0, dotIndex);
}

function normalizeLookupKey(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function createMappedNameResolver(map: Record<string, string>) {
  const normalizedEntries = new Map<string, string>();

  for (const [key, value] of Object.entries(map)) {
    normalizedEntries.set(normalizeLookupKey(key), value.trim());
  }

  return (input: string) => {
    const normalizedInput = normalizeLookupKey(input);
    return normalizedEntries.get(normalizedInput) ?? null;
  };
}

function createDeterministicEvidenceId(seed: string) {
  const hash = createHash("sha256").update(seed).digest("hex").slice(0, 32).split("");

  hash[12] = "5";
  hash[16] = ((Number.parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);

  return `${hash.slice(0, 8).join("")}-${hash.slice(8, 12).join("")}-${hash.slice(
    12,
    16,
  ).join("")}-${hash.slice(16, 20).join("")}-${hash.slice(20, 32).join("")}`;
}

function createTaxonomyLookup(rows: ActiveNamedRow[]) {
  const exactMatches = new Map<string, ActiveNamedRow>();
  const normalizedMatches = new Map<string, ActiveNamedRow>();

  for (const row of rows) {
    exactMatches.set(row.name, row);
    normalizedMatches.set(normalizeLookupKey(row.name), row);
  }

  return {
    resolve(name: string) {
      const trimmed = name.trim();

      if (!trimmed) {
        return null;
      }

      return exactMatches.get(trimmed) ?? normalizedMatches.get(normalizeLookupKey(trimmed)) ?? null;
    },
    resolveFirst(names: string[]) {
      for (const name of names) {
        const row = this.resolve(name);

        if (row) {
          return row;
        }
      }

      return null;
    },
  };
}

function buildResolutionCandidates(
  rawName: string,
  mappedName: string | null,
  fallbackName?: string | null,
) {
  const candidates = [mappedName, rawName.trim(), fallbackName ?? null];

  return [...new Set(candidates.filter((value): value is string => Boolean(value?.trim())))];
}

function validateEventDate(eventDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    throw new ImportSkipError(
      "invalid_metadata",
      `Event date "${eventDate}" must match YYYY-MM-DD.`,
    );
  }

  const date = new Date(`${eventDate}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== eventDate) {
    throw new ImportSkipError(
      "invalid_metadata",
      `Event date "${eventDate}" is not a valid calendar date.`,
    );
  }
}

function hashFileBytes(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function decodeNoteFile(bytes: Uint8Array) {
  const text = Buffer.from(bytes).toString("utf-8").trim();
  return text || null;
}

function buildPreviewItem(candidate: StructuralCandidate): ImportPreviewItem {
  return {
    evidenceType: candidate.pathMetadata.evidenceType,
    partner: candidate.partnerName,
    reportSection: candidate.reportSectionName,
    sourcePath: candidate.pathMetadata.sourcePath,
    theme: candidate.themeName,
  };
}

function toSkipStatus(code: SkipCode): EvidenceImportLogStatus {
  if (code === "duplicate") {
    return "skipped_duplicate";
  }

  if (code === "unsupported_type") {
    return "skipped_unsupported_type";
  }

  return "skipped_invalid_metadata";
}

async function loadActiveNamedRows(
  table: "partners" | "report_sections" | "themes",
): Promise<ActiveNamedRow[]> {
  const supabase = getSupabaseClient();
  const result = await supabase
    .from(table)
    .select("id, name, active, created_at")
    .eq("active", true);

  if (result.error) {
    throw new Error(`Unable to load ${table}: ${result.error.message}`);
  }

  return (result.data ?? []) as ActiveNamedRow[];
}

async function loadExistingEvidenceIds(ids: string[]) {
  const existingIds = new Set<string>();

  if (ids.length === 0) {
    return existingIds;
  }

  const supabase = getSupabaseClient();

  for (let index = 0; index < ids.length; index += LOOKUP_CHUNK_SIZE) {
    const chunk = ids.slice(index, index + LOOKUP_CHUNK_SIZE);
    const result = await supabase.from("evidence_items").select("id").in("id", chunk);

    if (result.error) {
      throw new Error(`Unable to check existing evidence imports: ${result.error.message}`);
    }

    for (const row of result.data ?? []) {
      existingIds.add(row.id);
    }
  }

  return existingIds;
}

async function findExistingEvidenceIdByHash(fileHash: string) {
  const supabase = getSupabaseClient();
  const result = await supabase
    .from("evidence_items")
    .select("id")
    .eq("file_hash", fileHash)
    .limit(1);

  if (result.error) {
    throw new Error(`Unable to check existing file hashes: ${result.error.message}`);
  }

  return result.data?.[0]?.id ?? null;
}

async function deleteStorageObject(storagePath: string) {
  const supabase = getSupabaseClient();
  const result = await supabase.storage.from(EVIDENCE_BUCKET).remove([storagePath]);

  if (result.error) {
    throw new Error(result.error.message);
  }
}

async function deleteEvidenceRecord(evidenceId: string) {
  const supabase = getSupabaseClient();
  const result = await supabase.from("evidence_items").delete().eq("id", evidenceId);

  if (result.error) {
    throw new Error(result.error.message);
  }
}

async function createImportLogEntry(payload: EvidenceImportLogInsertPayload) {
  const supabase = getSupabaseClient();
  const result = await supabase.from("evidence_import_log").insert(payload);

  if (result.error) {
    throw new Error(result.error.message);
  }
}

async function logImportOutcome(
  dryRun: boolean,
  status: EvidenceImportLogStatus,
  context: LogContext,
  errorMessage?: string | null,
) {
  if (dryRun) {
    return null;
  }

  try {
    await createImportLogEntry({
      error_message: errorMessage ?? null,
      evidence_item_id: context.evidenceItemId ?? null,
      file_hash: context.fileHash ?? null,
      file_path: context.sourcePath,
      partner: context.partnerName ?? null,
      report_section: context.reportSectionName ?? null,
      status,
      theme: context.themeName ?? null,
    });

    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Import log write failed.";
  }
}

function createEvidenceMetadata(
  candidate: StructuralCandidate,
  fileHash: string,
  bytes: Uint8Array,
): EvidenceInsertMetadata {
  const isNote = candidate.pathMetadata.evidenceType === "note";

  return {
    eventDate: candidate.pathMetadata.eventDate,
    evidenceType: candidate.pathMetadata.evidenceType,
    fileHash,
    fileMimeType: isNote
      ? null
      : candidate.driveFile.mimeType ||
        candidate.pathMetadata.fileMimeType ||
        "application/octet-stream",
    fileSize: isNote ? null : bytes.byteLength,
    id: candidate.evidenceId,
    keywords: null,
    locationId: null,
    notes: isNote ? decodeNoteFile(bytes) : null,
    originalFilename: isNote ? null : candidate.pathMetadata.originalFilename,
    partnerId: candidate.partnerRow.id,
    partnerName: candidate.partnerName,
    programTypeId: null,
    quarter: candidate.pathMetadata.quarter,
    reportSectionId: candidate.reportSectionRow?.id ?? null,
    reportSectionName: candidate.reportSectionName,
    sourceCategoryName: candidate.pathMetadata.categoryName,
    sourceDriveFileId: candidate.driveFile.id,
    sourcePath: candidate.pathMetadata.sourcePath,
    storageBucket: isNote ? null : EVIDENCE_BUCKET,
    storagePath: isNote ? null : null,
    themeId: candidate.themeRow.id,
    themeName: candidate.themeName,
    title: candidate.pathMetadata.title,
    verificationNote: IMPORT_VERIFICATION_NOTE,
    year: candidate.pathMetadata.year,
  };
}

export async function scanDriveFolder(folderId: string): Promise<DriveScannedFile[]> {
  const normalizedFolderId = parseDriveFolderId(folderId);
  const scannedFiles: DriveScannedFile[] = [];

  async function walk(currentFolderId: string, pathSegments: string[]): Promise<void> {
    const items = await listDriveFolderItems(currentFolderId);

    for (const item of items) {
      const nextPathSegments = [...pathSegments, item.name];

      if (item.mimeType === DRIVE_FOLDER_MIME_TYPE) {
        await walk(item.id, nextPathSegments);
        continue;
      }

      scannedFiles.push({
        ...item,
        relativePath: nextPathSegments.join("/"),
      });
    }
  }

  await walk(normalizedFolderId, []);
  return scannedFiles;
}

export function extractMetadataFromPath(filePath: string): DrivePathMetadata {
  const normalizedPath = filePath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  const segments = normalizedPath.split("/").filter(Boolean);

  if (segments.length !== 6) {
    throw new ImportSkipError(
      "invalid_metadata",
      "Expected Drive path format YEAR/QUARTER/PARTNER/CATEGORY/EVENT_FOLDER/FILE.",
    );
  }

  const [
    sourceYearFolder,
    sourceQuarterFolder,
    rawPartnerName,
    rawCategoryName,
    eventFolderName,
    originalFilename,
  ] = segments;

  const partnerName = rawPartnerName.trim();
  const categoryName = rawCategoryName.trim();

  if (!partnerName) {
    throw new ImportSkipError("invalid_metadata", "Partner folder name is empty.");
  }

  if (!categoryName) {
    throw new ImportSkipError("invalid_metadata", "Category folder name is empty.");
  }

  const eventDateMatch = eventFolderName.match(/^(\d{4}-\d{2}-\d{2})(?:_|$)/);

  if (!eventDateMatch) {
    throw new ImportSkipError(
      "invalid_metadata",
      "Event folder must begin with YYYY-MM-DD.",
    );
  }

  const eventDate = eventDateMatch[1];
  validateEventDate(eventDate);

  const extension = getFileExtension(originalFilename);
  const evidenceType = EXTENSION_TO_EVIDENCE_TYPE[extension];

  if (!evidenceType) {
    throw new ImportSkipError(
      "unsupported_type",
      `Unsupported file type "${extension || "(no extension)"}" for ${originalFilename}.`,
    );
  }

  const { quarter, year } = deriveQuarterAndYear(eventDate);
  const title = stripFileExtension(originalFilename).trim() || originalFilename;

  return {
    categoryName,
    eventDate,
    eventFolderName,
    evidenceType,
    fileMimeType: EXTENSION_TO_MIME_TYPE[extension] ?? null,
    originalFilename,
    partnerName,
    quarter,
    sourcePath: normalizedPath,
    sourceQuarterFolder,
    sourceYearFolder,
    title,
    year,
  };
}

export async function uploadToSupabaseStorage(file: StorageUploadFile) {
  const supabase = getSupabaseClient();
  const storagePath = buildEvidenceStoragePath({
    evidenceId: file.evidenceId,
    fileName: file.originalFilename,
    partnerName: file.partnerName,
    quarter: file.quarter,
    year: file.year,
  });

  const uploadResult = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .upload(storagePath, file.bytes, {
      cacheControl: "3600",
      contentType: file.contentType,
      upsert: false,
    });

  if (uploadResult.error) {
    throw new Error(uploadResult.error.message);
  }

  return {
    bucket: EVIDENCE_BUCKET,
    storagePath,
  };
}

export async function insertEvidenceRecord(metadata: EvidenceInsertMetadata) {
  const supabase = getSupabaseClient();
  const insertPayload = {
    ...buildEvidenceInsertPayload(metadata),
    file_hash: metadata.fileHash,
    verification_note: metadata.verificationNote,
  };
  const result = await supabase
    .from("evidence_items")
    .insert(insertPayload)
    .select("id")
    .single();

  if (result.error) {
    throw new Error(result.error.message);
  }

  if (metadata.reportSectionId) {
    const mappingResult = await supabase.from("evidence_item_report_sections").insert({
      evidence_item_id: result.data.id,
      report_section_id: metadata.reportSectionId,
    });

    if (mappingResult.error) {
      throw new Error(mappingResult.error.message);
    }
  }

  return result.data.id;
}

export async function runDriveImportCheck(): Promise<DriveImportCheckResult> {
  const checks: DriveImportCheckItem[] = [];

  async function runCheck(name: string, executor: () => Promise<string>) {
    try {
      const detail = await executor();
      checks.push({ detail, name, ok: true });
    } catch (error) {
      checks.push({
        detail: error instanceof Error ? error.message : "Unknown check failure.",
        name,
        ok: false,
      });
    }
  }

  await runCheck("Google Drive folder configuration", async () => {
    const folderId = parseDriveFolderId(readRequiredEnv("GOOGLE_DRIVE_FOLDER_ID"));
    return `Folder ID resolved to ${folderId}.`;
  });

  await runCheck("Google Drive access", async () => {
    const folderId = parseDriveFolderId(readRequiredEnv("GOOGLE_DRIVE_FOLDER_ID"));
    const items = await listDriveFolderItems(folderId);
    return `Top-level items visible: ${items.length}.`;
  });

  await runCheck("Supabase connection", async () => {
    const supabase = getSupabaseClient();
    const result = await supabase.from("partners").select("id").limit(1);

    if (result.error) {
      throw new Error(result.error.message);
    }

    return "Service-role connection is working.";
  });

  await runCheck("evidence_items.file_hash column", async () => {
    const supabase = getSupabaseClient();
    const result = await supabase.from("evidence_items").select("id, file_hash").limit(1);

    if (result.error) {
      throw new Error(result.error.message);
    }

    return "Column is accessible.";
  });

  await runCheck("evidence_import_log table", async () => {
    const supabase = getSupabaseClient();
    const result = await supabase.from("evidence_import_log").select("id").limit(1);

    if (result.error) {
      throw new Error(result.error.message);
    }

    return "Table is accessible.";
  });

  await runCheck("partners table", async () => {
    const rows = await loadActiveNamedRows("partners");
    return `Active rows visible: ${rows.length}.`;
  });

  await runCheck("themes table", async () => {
    const rows = await loadActiveNamedRows("themes");
    return `Active rows visible: ${rows.length}.`;
  });

  await runCheck("report_sections table", async () => {
    const rows = await loadActiveNamedRows("report_sections");
    return `Active rows visible: ${rows.length}.`;
  });

  await runCheck("evidence storage bucket", async () => {
    const supabase = getSupabaseClient();
    const result = await supabase.storage.listBuckets();

    if (result.error) {
      throw new Error(result.error.message);
    }

    const bucket = result.data?.find((item) => item.name === EVIDENCE_BUCKET);

    if (!bucket) {
      throw new Error(`Bucket "${EVIDENCE_BUCKET}" was not found.`);
    }

    return `Bucket "${bucket.name}" is available.`;
  });

  return {
    checks,
    ok: checks.every((check) => check.ok),
  };
}

export async function processDriveEvidence(
  options: ProcessDriveEvidenceOptions = {},
): Promise<DriveIngestionResult> {
  const dryRun = options.dryRun ?? false;
  const batchSize = options.batchSize ?? DRIVE_IMPORT_BATCH_SIZE;
  const batchDelayMs = options.batchDelayMs ?? DRIVE_IMPORT_BATCH_DELAY_MS;

  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error("batchSize must be a positive integer.");
  }

  if (!Number.isFinite(batchDelayMs) || batchDelayMs < 0) {
    throw new Error("batchDelayMs must be zero or a positive number.");
  }

  const scannedFiles = await scanDriveFolder(readRequiredEnv("GOOGLE_DRIVE_FOLDER_ID"));
  const partnerLookup = createTaxonomyLookup(await loadActiveNamedRows("partners"));
  const themeLookup = createTaxonomyLookup(await loadActiveNamedRows("themes"));
  const reportSectionLookup = createTaxonomyLookup(
    await loadActiveNamedRows("report_sections"),
  );
  const resolvePartnerMappedName = createMappedNameResolver(PARTNER_MAP);
  const resolveThemeMappedName = createMappedNameResolver(THEME_MAP);
  const resolveReportSectionMappedName = createMappedNameResolver(REPORT_SECTION_MAP);
  const skippedItems: ImportIssue[] = [];
  const errorItems: ImportErrorItem[] = [];
  const importedItems: ImportPreviewItem[] = [];
  const wouldImportItems: ImportPreviewItem[] = [];
  const structuralCandidates: StructuralCandidate[] = [];

  const skipSummary = {
    duplicate: 0,
    invalidMetadata: 0,
    unsupportedType: 0,
  };

  const recordSkip = async (
    code: SkipCode,
    reason: string,
    sourcePath: string,
    context: Omit<LogContext, "sourcePath"> = {},
  ) => {
    skippedItems.push({ code, reason, sourcePath });

    if (code === "duplicate") {
      skipSummary.duplicate += 1;
    } else if (code === "unsupported_type") {
      skipSummary.unsupportedType += 1;
    } else {
      skipSummary.invalidMetadata += 1;
    }

    const logError = await logImportOutcome(
      dryRun,
      toSkipStatus(code),
      {
        ...context,
        sourcePath,
      },
      reason,
    );

    if (logError) {
      errorItems.push({
        reason: `Import log write failed: ${logError}`,
        sourcePath,
      });
    }
  };

  const recordError = async (
    reason: string,
    sourcePath: string,
    context: Omit<LogContext, "sourcePath"> = {},
  ) => {
    errorItems.push({ reason, sourcePath });

    const logError = await logImportOutcome(
      dryRun,
      "error",
      {
        ...context,
        sourcePath,
      },
      reason,
    );

    if (logError) {
      errorItems.push({
        reason: `Import log write failed: ${logError}`,
        sourcePath,
      });
    }
  };

  const defaultThemeName = readOptionalEnv("GOOGLE_DRIVE_DEFAULT_THEME_NAME");

  for (const driveFile of scannedFiles) {
    if (driveFile.mimeType.startsWith("application/vnd.google-apps.")) {
      await recordSkip(
        "unsupported_type",
        "Google Workspace native files are not supported by this importer.",
        driveFile.relativePath,
      );
      continue;
    }

    let pathMetadata: DrivePathMetadata;

    try {
      pathMetadata = extractMetadataFromPath(driveFile.relativePath);
    } catch (error) {
      if (error instanceof ImportSkipError) {
        await recordSkip(error.code, error.message, driveFile.relativePath);
        continue;
      }

      await recordError(
        error instanceof Error ? error.message : "Drive path metadata extraction failed.",
        driveFile.relativePath,
      );
      continue;
    }

    const partnerNameCandidates = buildResolutionCandidates(
      pathMetadata.partnerName,
      resolvePartnerMappedName(pathMetadata.partnerName),
    );
    const partnerRow = partnerLookup.resolveFirst(partnerNameCandidates);

    if (!partnerRow) {
      await recordSkip(
        "invalid_metadata",
        `Partner "${pathMetadata.partnerName}" was not found in the partners table.`,
        pathMetadata.sourcePath,
        {
          partnerName: partnerNameCandidates[0] ?? pathMetadata.partnerName,
        },
      );
      continue;
    }

    const themeNameCandidates = buildResolutionCandidates(
      pathMetadata.categoryName,
      resolveThemeMappedName(pathMetadata.categoryName),
      defaultThemeName,
    );
    const themeRow = themeLookup.resolveFirst(themeNameCandidates);

    if (!themeRow) {
      await recordSkip(
        "invalid_metadata",
        `Theme could not be resolved from category "${pathMetadata.categoryName}".`,
        pathMetadata.sourcePath,
        {
          partnerName: partnerRow.name,
          themeName: themeNameCandidates[0] ?? pathMetadata.categoryName,
        },
      );
      continue;
    }

    const reportSectionNameCandidates = buildResolutionCandidates(
      pathMetadata.categoryName,
      resolveReportSectionMappedName(pathMetadata.categoryName),
    );
    const reportSectionRow = reportSectionLookup.resolveFirst(reportSectionNameCandidates);
    const reportSectionName = reportSectionRow?.name ?? null;

    structuralCandidates.push({
      driveFile,
      evidenceId: createDeterministicEvidenceId(`google-drive:${driveFile.id}`),
      partnerName: partnerRow.name,
      partnerRow,
      pathMetadata,
      reportSectionName,
      reportSectionRow,
      themeName: themeRow.name,
      themeRow,
    });
  }

  const existingEvidenceIds = await loadExistingEvidenceIds(
    structuralCandidates.map((candidate) => candidate.evidenceId),
  );
  const seenFileHashes = new Set<string>();
  let storageUploaded = 0;
  let sqlRecordsCreated = 0;
  const batches = chunkItems(structuralCandidates, batchSize);

  for (const [batchIndex, batch] of batches.entries()) {
    for (const candidate of batch) {
      if (existingEvidenceIds.has(candidate.evidenceId)) {
        await recordSkip(
          "duplicate",
          "Evidence already exists for this Google Drive file.",
          candidate.pathMetadata.sourcePath,
          {
            partnerName: candidate.partnerName,
            reportSectionName: candidate.reportSectionName,
            themeName: candidate.themeName,
          },
        );
        continue;
      }

      let bytes: Uint8Array;

      try {
        bytes = await downloadDriveFileBytes(candidate.driveFile.id);
      } catch (error) {
        await recordError(
          error instanceof Error ? error.message : "File download from Google Drive failed.",
          candidate.pathMetadata.sourcePath,
          {
            partnerName: candidate.partnerName,
            reportSectionName: candidate.reportSectionName,
            themeName: candidate.themeName,
          },
        );
        continue;
      }

      const fileHash = hashFileBytes(bytes);

      if (seenFileHashes.has(fileHash)) {
        await recordSkip(
          "duplicate",
          "A file with the same SHA-256 hash was already processed in this batch run.",
          candidate.pathMetadata.sourcePath,
          {
            fileHash,
            partnerName: candidate.partnerName,
            reportSectionName: candidate.reportSectionName,
            themeName: candidate.themeName,
          },
        );
        continue;
      }

      let existingEvidenceIdByHash: string | null;

      try {
        existingEvidenceIdByHash = await findExistingEvidenceIdByHash(fileHash);
      } catch (error) {
        await recordError(
          error instanceof Error
            ? error.message
            : "Hash duplicate check failed against evidence_items.",
          candidate.pathMetadata.sourcePath,
          {
            fileHash,
            partnerName: candidate.partnerName,
            reportSectionName: candidate.reportSectionName,
            themeName: candidate.themeName,
          },
        );
        continue;
      }

      if (existingEvidenceIdByHash) {
        await recordSkip(
          "duplicate",
          `A matching file hash already exists on evidence item ${existingEvidenceIdByHash}.`,
          candidate.pathMetadata.sourcePath,
          {
            evidenceItemId: existingEvidenceIdByHash,
            fileHash,
            partnerName: candidate.partnerName,
            reportSectionName: candidate.reportSectionName,
            themeName: candidate.themeName,
          },
        );
        continue;
      }

      const previewItem = buildPreviewItem(candidate);
      seenFileHashes.add(fileHash);

      if (dryRun) {
        wouldImportItems.push(previewItem);
        continue;
      }

      const metadata = createEvidenceMetadata(candidate, fileHash, bytes);
      let uploadedStoragePath: string | null = null;
      let insertedEvidenceId: string | null = null;

      try {
        if (metadata.evidenceType !== "note") {
          const uploaded = await uploadToSupabaseStorage({
            bytes,
            contentType: metadata.fileMimeType ?? "application/octet-stream",
            evidenceId: metadata.id,
            originalFilename: candidate.pathMetadata.originalFilename,
            partnerName: candidate.partnerName,
            quarter: metadata.quarter,
            year: metadata.year,
          });

          uploadedStoragePath = uploaded.storagePath;
          metadata.storageBucket = uploaded.bucket;
          metadata.storagePath = uploaded.storagePath;
        }

        insertedEvidenceId = await insertEvidenceRecord(metadata);
        importedItems.push(previewItem);
        sqlRecordsCreated += 1;
        storageUploaded += metadata.evidenceType === "note" ? 0 : 1;

        const logError = await logImportOutcome(dryRun, "imported", {
          evidenceItemId: insertedEvidenceId,
          fileHash,
          partnerName: candidate.partnerName,
          reportSectionName: candidate.reportSectionName,
          sourcePath: candidate.pathMetadata.sourcePath,
          themeName: candidate.themeName,
        });

        if (logError) {
          errorItems.push({
            reason: `Import log write failed: ${logError}`,
            sourcePath: candidate.pathMetadata.sourcePath,
          });
        }
      } catch (error) {
        const cleanupWarnings: string[] = [];

        if (insertedEvidenceId) {
          try {
            await deleteEvidenceRecord(insertedEvidenceId);
          } catch (cleanupError) {
            cleanupWarnings.push(
              cleanupError instanceof Error
                ? `Failed to delete evidence row: ${cleanupError.message}`
                : "Failed to delete evidence row.",
            );
          }
        }

        if (uploadedStoragePath) {
          try {
            await deleteStorageObject(uploadedStoragePath);
          } catch (cleanupError) {
            cleanupWarnings.push(
              cleanupError instanceof Error
                ? `Failed to delete storage object: ${cleanupError.message}`
                : "Failed to delete storage object.",
            );
          }
        }

        const baseMessage =
          error instanceof Error ? error.message : "Unexpected import failure.";
        const message =
          cleanupWarnings.length > 0
            ? `${baseMessage} Cleanup warnings: ${cleanupWarnings.join(" ")}`
            : baseMessage;

        await recordError(message, candidate.pathMetadata.sourcePath, {
          evidenceItemId: insertedEvidenceId,
          fileHash,
          partnerName: candidate.partnerName,
          reportSectionName: candidate.reportSectionName,
          themeName: candidate.themeName,
        });
      }
    }

    if (batchIndex < batches.length - 1) {
      await wait(batchDelayMs);
    }
  }

  return {
    dryRun,
    errorItems,
    errors: errorItems.length,
    imported: importedItems.length,
    importedItems,
    scanned: scannedFiles.length,
    skipped: skippedItems.length,
    skippedItems,
    skipSummary,
    sqlRecordsCreated,
    storageUploaded,
    wouldImport: wouldImportItems.length,
    wouldImportItems,
  };
}
