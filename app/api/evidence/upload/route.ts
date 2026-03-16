import {
  buildEvidenceStoragePath,
  deriveQuarterAndYear,
  EVIDENCE_BUCKET,
  validateFileForEvidenceType,
} from "@/lib/evidence";
import {
  buildEvidenceInsertPayload,
  isEvidenceType,
  toNullableString,
  validateEvidenceStorageConsistency,
  type EvidenceCreateRequestBody,
} from "@/lib/evidence-write";
import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";

type UploadFormDataPayload = {
  id: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  partnerId: string;
  themeId: string;
  locationId: string | null;
  programTypeId: string | null;
  evidenceType: EvidenceCreateRequestBody["evidenceType"];
  eventDate: string;
  file: File | null;
};

type UploadRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
};

const defaultDeps: UploadRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
};

function readRequiredString(formData: FormData, key: string) {
  const value = formData.get(key);

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseUploadFormData(formData: FormData): UploadFormDataPayload | null {
  const id = readRequiredString(formData, "id");
  const title = readRequiredString(formData, "title");
  const partnerId = readRequiredString(formData, "partnerId");
  const themeId = readRequiredString(formData, "themeId");
  const eventDate = readRequiredString(formData, "eventDate");
  const evidenceTypeRaw = readRequiredString(formData, "evidenceType");

  if (!id || !title || !partnerId || !themeId || !eventDate || !evidenceTypeRaw) {
    return null;
  }

  if (!isEvidenceType(evidenceTypeRaw)) {
    return null;
  }

  const fileEntry = formData.get("file");
  const file = fileEntry instanceof File ? fileEntry : null;

  return {
    id,
    title,
    keywords: toNullableString(formData.get("keywords")),
    notes: toNullableString(formData.get("notes")),
    partnerId,
    themeId,
    locationId: toNullableString(formData.get("locationId")),
    programTypeId: toNullableString(formData.get("programTypeId")),
    evidenceType: evidenceTypeRaw,
    eventDate,
    file,
  };
}

export async function handleEvidenceUploadPost(
  request: Request,
  deps: UploadRouteDeps = defaultDeps,
) {
  const auth = await deps.requireApiUserFn(request);

  if ("response" in auth) {
    return auth.response;
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid multipart form payload." }, { status: 400 });
  }

  const payload = parseUploadFormData(formData);

  if (!payload) {
    return Response.json(
      { error: "Request payload is invalid for evidence upload." },
      { status: 400 },
    );
  }

  if (payload.evidenceType === "note" && payload.file) {
    return Response.json(
      { error: "Note evidence must not include a file upload." },
      { status: 400 },
    );
  }

  const fileValidationError = validateFileForEvidenceType(
    payload.file,
    payload.evidenceType,
  );

  if (fileValidationError) {
    return Response.json({ error: fileValidationError }, { status: 400 });
  }

  let quarterYear: ReturnType<typeof deriveQuarterAndYear>;

  try {
    quarterYear = deriveQuarterAndYear(payload.eventDate);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Event date is invalid for quarter logic.",
      },
      { status: 400 },
    );
  }

  const supabase = deps.getSupabaseServiceClient();

  const partnerLookup = await supabase
    .from("partners")
    .select("name")
    .eq("id", payload.partnerId)
    .single();

  if (partnerLookup.error || !partnerLookup.data?.name) {
    return Response.json({ error: "Partner could not be resolved." }, { status: 400 });
  }

  const isNoteEvidence = payload.evidenceType === "note";
  let uploadedStoragePath: string | null = null;

  const createBody: EvidenceCreateRequestBody = isNoteEvidence
    ? {
        id: payload.id,
        title: payload.title,
        keywords: payload.keywords,
        notes: payload.notes,
        partnerId: payload.partnerId,
        themeId: payload.themeId,
        locationId: payload.locationId,
        programTypeId: payload.programTypeId,
        evidenceType: "note",
        eventDate: payload.eventDate,
        quarter: quarterYear.quarter,
        year: quarterYear.year,
        storageBucket: null,
        storagePath: null,
        originalFilename: null,
        fileMimeType: null,
        fileSize: null,
      }
    : {
        id: payload.id,
        title: payload.title,
        keywords: payload.keywords,
        notes: payload.notes,
        partnerId: payload.partnerId,
        themeId: payload.themeId,
        locationId: payload.locationId,
        programTypeId: payload.programTypeId,
        evidenceType: payload.evidenceType,
        eventDate: payload.eventDate,
        quarter: quarterYear.quarter,
        year: quarterYear.year,
        storageBucket: EVIDENCE_BUCKET,
        storagePath: buildEvidenceStoragePath({
          evidenceId: payload.id,
          year: quarterYear.year,
          quarter: quarterYear.quarter,
          partnerName: partnerLookup.data.name,
          fileName: payload.file!.name,
        }),
        originalFilename: payload.file!.name,
        fileMimeType: payload.file!.type || "application/octet-stream",
        fileSize: payload.file!.size,
      };

  const storageConsistencyError = validateEvidenceStorageConsistency(createBody);

  if (storageConsistencyError) {
    return Response.json({ error: storageConsistencyError }, { status: 400 });
  }

  if (!isNoteEvidence) {
    const uploadResult = await supabase.storage
      .from(EVIDENCE_BUCKET)
      .upload(createBody.storagePath!, payload.file!, {
        cacheControl: "3600",
        contentType: createBody.fileMimeType || "application/octet-stream",
        upsert: false,
      });

    if (uploadResult.error) {
      return Response.json(
        {
          error: `Storage upload failed: ${uploadResult.error.message}. No database row was created.`,
        },
        { status: 400 },
      );
    }

    uploadedStoragePath = createBody.storagePath;
  }

  try {
    const insertResult = await supabase
      .from("evidence_items")
      .insert(buildEvidenceInsertPayload(createBody))
      .select("id")
      .single();

    if (insertResult.error) {
      if (uploadedStoragePath) {
        await supabase.storage.from(EVIDENCE_BUCKET).remove([uploadedStoragePath]);
      }

      return Response.json({ error: insertResult.error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      evidenceId: insertResult.data.id,
      quarter: createBody.quarter,
      year: createBody.year,
      evidenceType: createBody.evidenceType,
      createdByUserId: auth.userId,
    });
  } catch (error) {
    if (uploadedStoragePath) {
      await supabase.storage.from(EVIDENCE_BUCKET).remove([uploadedStoragePath]);
    }

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while uploading evidence.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handleEvidenceUploadPost(request);
}
