import { validateReportDraftWriteBody } from "@/lib/report-draft-write";
import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";

type ReportDraftPostRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
};

const defaultDeps: ReportDraftPostRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
};

export async function handleReportDraftPost(
  request: Request,
  deps: ReportDraftPostRouteDeps = defaultDeps,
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
      .insert({
        quarter: body.quarter,
        year: body.year,
        filters_json: body.filtersJson,
        content_json: body.contentJson,
      })
      .select("id, created_at, updated_at")
      .single();

    if (result.error) {
      return Response.json({ error: result.error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      draftId: result.data.id,
      createdAt: result.data.created_at,
      updatedAt: result.data.updated_at,
      createdByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while creating report draft.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handleReportDraftPost(request);
}
