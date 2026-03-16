import {
  buildEvidenceInsertPayload,
  parseEvidenceCreateBody,
  validateEvidenceStorageConsistency,
} from "@/lib/evidence-write";
import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";

type EvidenceCreateRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
};

const defaultDeps: EvidenceCreateRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
};

export async function handleEvidenceCreatePost(
  request: Request,
  deps: EvidenceCreateRouteDeps = defaultDeps,
) {
  const auth = await deps.requireApiUserFn(request);

  if ("response" in auth) {
    return auth.response;
  }

  let parsedJson: unknown;

  try {
    parsedJson = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const body = parseEvidenceCreateBody(parsedJson);

  if (!body) {
    return Response.json(
      { error: "Request payload is invalid for evidence create." },
      { status: 400 },
    );
  }

  const storageError = validateEvidenceStorageConsistency(body);

  if (storageError) {
    return Response.json({ error: storageError }, { status: 400 });
  }

  try {
    const supabase = deps.getSupabaseServiceClient();
    const insertResult = await supabase
      .from("evidence_items")
      .insert(buildEvidenceInsertPayload(body))
      .select("id")
      .single();

    if (insertResult.error) {
      return Response.json({ error: insertResult.error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      evidenceId: insertResult.data.id,
      createdByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while creating evidence item.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handleEvidenceCreatePost(request);
}
