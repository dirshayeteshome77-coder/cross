import { validateReportDraftWriteBody } from "@/lib/report-draft-write";
import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type ReportDraftPatchRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
};

const defaultDeps: ReportDraftPatchRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
};

export async function handleReportDraftPatch(
  request: Request,
  context: RouteContext,
  deps: ReportDraftPatchRouteDeps = defaultDeps,
) {
  const auth = await deps.requireApiUserFn(request);

  if ("response" in auth) {
    return auth.response;
  }

  const params = await context.params;

  if (!params.id) {
    return Response.json({ error: "Draft ID is required." }, { status: 400 });
  }

  let parsedJson: unknown;

  try {
    parsedJson = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateReportDraftWriteBody(parsedJson);

  if ("error" in validation) {
    return Response.json(
      { error: validation.error },
      { status: 400 },
    );
  }

  const body = validation.data;

  try {
    const supabase = deps.getSupabaseServiceClient();
    const result = await supabase
      .from("report_drafts")
      .update({
        quarter: body.quarter,
        year: body.year,
        filters_json: body.filtersJson,
        content_json: body.contentJson,
      })
      .eq("id", params.id)
      .select("updated_at")
      .single();

    if (result.error) {
      return Response.json({ error: result.error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      draftId: params.id,
      updatedAt: result.data.updated_at,
      updatedByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while updating report draft.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleReportDraftPatch(request, context);
}
