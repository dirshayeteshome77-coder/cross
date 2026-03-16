import { parseEvidenceDetailUpdateBody } from "@/lib/evidence-detail-write";
import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type DetailRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
  nowIso: () => string;
};

const defaultDeps: DetailRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
  nowIso: () => new Date().toISOString(),
};

export async function handleEvidenceDetailPatch(
  request: Request,
  context: RouteContext,
  deps: DetailRouteDeps = defaultDeps,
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

  const body = parseEvidenceDetailUpdateBody(parsedJson);

  if (!body) {
    return Response.json(
      { error: "Request payload is invalid for evidence detail update." },
      { status: 400 },
    );
  }

  try {
    const supabase = deps.getSupabaseServiceClient();
    const verifiedAt = body.verified
      ? body.existingVerifiedAt ?? deps.nowIso()
      : null;

    const updateResult = await supabase
      .from("evidence_items")
      .update({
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
        verified: body.verified,
        verified_at: verifiedAt,
        verification_note: body.verificationNote,
      })
      .eq("id", params.id)
      .select("id");

    if (updateResult.error) {
      return Response.json({ error: updateResult.error.message }, { status: 400 });
    }

    if (!updateResult.data || updateResult.data.length === 0) {
      return Response.json({ error: "Evidence item not found." }, { status: 404 });
    }

    const mappingDeleteResult = await supabase
      .from("evidence_item_report_sections")
      .delete()
      .eq("evidence_item_id", params.id);

    if (mappingDeleteResult.error) {
      return Response.json(
        { error: `Mapping delete failed: ${mappingDeleteResult.error.message}` },
        { status: 400 },
      );
    }

    const uniqueReportSectionIds = Array.from(new Set(body.reportSectionIds));

    if (uniqueReportSectionIds.length > 0) {
      const mappingInsertResult = await supabase
        .from("evidence_item_report_sections")
        .insert(
          uniqueReportSectionIds.map((reportSectionId) => ({
            evidence_item_id: params.id,
            report_section_id: reportSectionId,
          })),
        );

      if (mappingInsertResult.error) {
        return Response.json(
          { error: `Mapping insert failed: ${mappingInsertResult.error.message}` },
          { status: 400 },
        );
      }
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
            : "Unexpected server error while updating evidence.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleEvidenceDetailPatch(request, context);
}
