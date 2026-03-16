import { getSupabaseServerServiceRoleClient } from "@/lib/supabase/server";
import { requireApiUser } from "@/app/api/_utils/auth";
import {
  getSettingsSingularLabel,
  parseSettingsCreatePayload,
  parseSettingsUpdatePayload,
  validateSettingsRowsForPayload,
  validateSettingsPayloadForTable,
  type SettingsTableKey,
  type SettingsValidationRow,
} from "@/lib/settings-taxonomy-write";

type SettingsRouteDeps = {
  requireApiUserFn: typeof requireApiUser;
  getSupabaseServiceClient: typeof getSupabaseServerServiceRoleClient;
};

const defaultDeps: SettingsRouteDeps = {
  requireApiUserFn: requireApiUser,
  getSupabaseServiceClient: getSupabaseServerServiceRoleClient,
};

async function loadSettingsValidationRows(
  supabase: ReturnType<typeof getSupabaseServerServiceRoleClient>,
  table: SettingsTableKey,
) {
  const result =
    table === "locations"
      ? await supabase.from("locations").select("id, name, active, parent_id")
      : await supabase.from(table).select("id, name, active");

  if (result.error) {
    throw new Error(result.error.message);
  }

  return (result.data ?? []) as SettingsValidationRow[];
}

function formatSettingsMutationError(table: SettingsTableKey, message: string) {
  if (/duplicate key|already exists/i.test(message)) {
    return `${getSettingsSingularLabel(table)} already exists. Rename it or update the existing row.`;
  }

  return message;
}

export async function handleSettingsPost(
  request: Request,
  deps: SettingsRouteDeps = defaultDeps,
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

  const payload = parseSettingsCreatePayload(parsedJson);

  if (!payload) {
    return Response.json({ error: "Invalid create payload." }, { status: 400 });
  }

  const validationError = validateSettingsPayloadForTable(payload);

  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  try {
    const supabase = deps.getSupabaseServiceClient();
    const validationRows = await loadSettingsValidationRows(supabase, payload.table);
    const businessRuleError = validateSettingsRowsForPayload(
      payload,
      validationRows,
    );

    if (businessRuleError) {
      return Response.json({ error: businessRuleError }, { status: 400 });
    }

    if (payload.table === "locations") {
      const result = await supabase.from("locations").insert({
        name: payload.name,
        active: payload.active,
        parent_id: payload.parentId ?? null,
      });

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    } else if (payload.table === "report_sections") {
      const result = await supabase.from("report_sections").insert({
        name: payload.name,
        active: payload.active,
        sort_order: payload.sortOrder ?? 0,
      });

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    } else {
      const result = await supabase.from(payload.table).insert({
        name: payload.name,
        active: payload.active,
      });

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    }

    return Response.json({
      ok: true,
      table: payload.table,
      createdByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while creating taxonomy row.",
      },
      { status: 500 },
    );
  }
}

export async function handleSettingsPatch(
  request: Request,
  deps: SettingsRouteDeps = defaultDeps,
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

  const payload = parseSettingsUpdatePayload(parsedJson);

  if (!payload) {
    return Response.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const validationError = validateSettingsPayloadForTable(payload);

  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  try {
    const supabase = deps.getSupabaseServiceClient();
    const validationRows = await loadSettingsValidationRows(supabase, payload.table);
    const businessRuleError = validateSettingsRowsForPayload(
      payload,
      validationRows,
    );

    if (businessRuleError) {
      return Response.json({ error: businessRuleError }, { status: 400 });
    }

    if (payload.table === "locations") {
      const result = await supabase
        .from("locations")
        .update({
          name: payload.name,
          active: payload.active,
          parent_id: payload.parentId ?? null,
        })
        .eq("id", payload.id);

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    } else if (payload.table === "report_sections") {
      const result = await supabase
        .from("report_sections")
        .update({
          name: payload.name,
          active: payload.active,
          sort_order: payload.sortOrder ?? 0,
        })
        .eq("id", payload.id);

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    } else {
      const result = await supabase
        .from(payload.table)
        .update({
          name: payload.name,
          active: payload.active,
        })
        .eq("id", payload.id);

      if (result.error) {
        return Response.json(
          {
            error: formatSettingsMutationError(payload.table, result.error.message),
          },
          { status: 400 },
        );
      }
    }

    return Response.json({
      ok: true,
      table: payload.table,
      updatedId: payload.id,
      updatedByUserId: auth.userId,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while updating taxonomy row.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handleSettingsPost(request);
}

export async function PATCH(request: Request) {
  return handleSettingsPatch(request);
}
