import assert from "node:assert/strict";
import test from "node:test";
import {
  handleSettingsPatch,
  handleSettingsPost,
} from "@/app/api/settings/taxonomy/route";

type SettingsPostDeps = NonNullable<Parameters<typeof handleSettingsPost>[1]>;
type SettingsPatchDeps = NonNullable<Parameters<typeof handleSettingsPatch>[1]>;

function createSettingsSupabase(options?: {
  rowsByTable?: Partial<
    Record<
      "partners" | "themes" | "locations" | "program_types" | "report_sections",
      Array<Record<string, unknown>>
    >
  >;
  insertErrorMessage?: string;
  updateErrorMessage?: string;
}) {
  return {
    from: (table: string) => ({
      select: async () => ({
        data: options?.rowsByTable?.[
          table as keyof NonNullable<typeof options.rowsByTable>
        ] ?? [],
        error: null,
      }),
      insert: async () => ({
        error: options?.insertErrorMessage
          ? { message: options.insertErrorMessage }
          : null,
      }),
      update: () => ({
        eq: async () => ({
          error: options?.updateErrorMessage
            ? { message: options.updateErrorMessage }
            : null,
        }),
      }),
    }),
  };
}

function makeJsonRequest(method: "POST" | "PATCH", body: unknown) {
  return new Request("http://localhost/api/settings/taxonomy", {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

test("settings POST returns auth failure response from dependency", async () => {
  const deps: SettingsPostDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<SettingsPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase() as ReturnType<SettingsPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPost(
    makeJsonRequest("POST", {
      table: "partners",
      name: "Partner A",
    }),
    deps,
  );

  assert.equal(response.status, 401);
});

test("settings POST returns 400 for invalid payload", async () => {
  const deps: SettingsPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase() as ReturnType<SettingsPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPost(
    makeJsonRequest("POST", {
      table: "not-a-table",
      name: "Name",
    }),
    deps,
  );

  assert.equal(response.status, 400);
});

test("settings POST returns 400 for table validation error", async () => {
  const deps: SettingsPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase() as ReturnType<SettingsPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPost(
    makeJsonRequest("POST", {
      table: "partners",
      name: "Partner A",
      parentId: "location-1",
    }),
    deps,
  );

  assert.equal(response.status, 400);
});

test("settings POST returns 200 for successful create", async () => {
  const deps: SettingsPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase() as ReturnType<SettingsPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPost(
    makeJsonRequest("POST", {
      table: "report_sections",
      name: "Section 9",
      sortOrder: 9,
      active: true,
    }),
    deps,
  );
  const payload = (await response.json()) as { ok: boolean; table: string };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.table, "report_sections");
});

test("settings POST returns 400 for duplicate unique taxonomy names", async () => {
  const deps: SettingsPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase({
        rowsByTable: {
          partners: [
            {
              id: "partner-1",
              name: "Partner A",
              active: true,
            },
          ],
        },
      }) as ReturnType<SettingsPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPost(
    makeJsonRequest("POST", {
      table: "partners",
      name: "partner a",
    }),
    deps,
  );
  const payload = (await response.json()) as { error: string };

  assert.equal(response.status, 400);
  assert.equal(payload.error, 'Partner "partner a" already exists.');
});

test("settings PATCH returns 400 when supabase update fails", async () => {
  const deps: SettingsPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase({
        updateErrorMessage: "Update failed",
      }) as ReturnType<SettingsPatchDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPatch(
    makeJsonRequest("PATCH", {
      table: "themes",
      id: "theme-1",
      name: "Theme Updated",
      active: true,
    }),
    deps,
  );

  assert.equal(response.status, 400);
});

test("settings PATCH returns 200 for successful update", async () => {
  const deps: SettingsPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase() as ReturnType<SettingsPatchDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPatch(
    makeJsonRequest("PATCH", {
      table: "themes",
      id: "theme-1",
      name: "Theme Updated",
      active: true,
    }),
    deps,
  );
  const payload = (await response.json()) as { ok: boolean; updatedId: string };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.updatedId, "theme-1");
});

test("settings PATCH returns 400 when trying to deactivate the last active required taxonomy row", async () => {
  const deps: SettingsPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<SettingsPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createSettingsSupabase({
        rowsByTable: {
          themes: [
            {
              id: "theme-1",
              name: "Theme A",
              active: true,
            },
          ],
        },
      }) as ReturnType<SettingsPatchDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleSettingsPatch(
    makeJsonRequest("PATCH", {
      table: "themes",
      id: "theme-1",
      name: "Theme A",
      active: false,
    }),
    deps,
  );
  const payload = (await response.json()) as { error: string };

  assert.equal(response.status, 400);
  assert.equal(payload.error, "At least one active theme is required.");
});
