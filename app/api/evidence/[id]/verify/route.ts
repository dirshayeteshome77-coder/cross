import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { parseEvidenceVerifyBody } from "@/lib/evidence-verify-write";
import { requireApiUser } from "@/app/api/_utils/auth";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type VerifyRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
  nowIso: () => string;
};

const defaultDeps: VerifyRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
  nowIso: () => new Date().toISOString(),
};

export async function handleVerifyPost(
  request: Request,
  context: RouteContext,
  deps: VerifyRouteDeps = defaultDeps,
) {
  const auth = await deps.requireApiUserFn(request);

  if ("response" in auth) {
    return auth.response;
  }

  const params = await context.params;

  if (!params.id) {
    return Response.json({ error: "Evidence ID is required." }, { status: 400 });
  }

  let parsedJson: unknown;

  try {
    parsedJson = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const body = parseEvidenceVerifyBody(parsedJson);

  if (!body) {
    return Response.json(
      { error: "Request payload is invalid for verify action." },
      { status: 400 },
    );
  }

  try {
    const supabase = deps.getSupabaseServiceClient();
    const result = await supabase
      .from("evidence_items")
      .update({
        verified: true,
        verified_at: deps.nowIso(),
        verification_note: body.verificationNote,
      })
      .eq("id", params.id)
      .eq("verified", false)
      .select("id");

    if (result.error) {
      return Response.json({ error: result.error.message }, { status: 400 });
    }

    if (!result.data || result.data.length === 0) {
      return Response.json(
        { error: "Evidence item was not updated. It may already be verified." },
        { status: 409 },
      );
    }

    return Response.json({
      ok: true,
      updatedEvidenceId: params.id,
      updatedByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while verifying evidence.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  return handleVerifyPost(request, context);
}
