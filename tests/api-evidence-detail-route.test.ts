import assert from "node:assert/strict";
import test from "node:test";
import { handleEvidenceDetailPatch } from "@/app/api/evidence/[id]/detail/route";

type DetailDeps = NonNullable<Parameters<typeof handleEvidenceDetailPatch>[2]>;

function createDetailPayload(overrides?: Record<string, unknown>) {
  return {
    title: "Evidence title",
    keywords: "alpha, beta",
    notes: "Evidence note",
    partnerId: "partner-1",
    themeId: "theme-1",
    locationId: null,
    programTypeId: null,
    eventDate: "2026-05-12",
    quarter: "Q1",
    year: 2026,
    verified: false,
    verificationNote: null,
    reportSectionIds: ["section-1", "section-2"],
    existingVerifiedAt: null,
    ...(overrides ?? {}),
  };
}

function makeJsonRequest(body: unknown) {
  return new Request("http://localhost/api/evidence/e-1/detail", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makeContext(id: string) {
  return {
    params: Promise.resolve({ id }),
  };
}

function createDetailSupabase(options?: {
  updateErrorMessage?: string;
  updateData?: Array<{ id: string }>;
  mappingDeleteErrorMessage?: string;
  mappingInsertErrorMessage?: string;
}) {
  const state = {
    updatedPayload: null as Record<string, unknown> | null,
  };

  return {
    state,
    from: (table: string) => {
      if (table === "evidence_items") {
        return {
          update: (payload: Record<string, unknown>) => {
            state.updatedPayload = payload;

            return ({
            eq: () => ({
              select: async () => ({
                data: options?.updateData ?? [{ id: "e-1" }],
                error: options?.updateErrorMessage
                  ? { message: options.updateErrorMessage }
                  : null,
              }),
            }),
          })},
        };
      }

      if (table === "evidence_item_report_sections") {
        return {
          delete: () => ({
            eq: async () => ({
              error: options?.mappingDeleteErrorMessage
                ? { message: options.mappingDeleteErrorMessage }
                : null,
            }),
          }),
          insert: async () => ({
            error: options?.mappingInsertErrorMessage
              ? { message: options.mappingInsertErrorMessage }
              : null,
          }),
        };
      }

      throw new Error(`Unexpected table requested: ${table}`);
    },
  };
}

test("detail route returns auth failure response from dependency", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase() as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(createDetailPayload()),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 401);
});

test("detail route returns 400 when id is missing", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase() as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(createDetailPayload()),
    makeContext(""),
    deps,
  );

  assert.equal(response.status, 400);
});

test("detail route returns 400 for invalid payload", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase() as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest({ title: "" }),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("detail route returns 404 when evidence row is not found", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase({
        updateData: [],
      }) as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(createDetailPayload()),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 404);
});

test("detail route returns 400 when mapping delete fails", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase({
        mappingDeleteErrorMessage: "Delete failed",
      }) as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(createDetailPayload()),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("detail route returns 400 when mapping insert fails", async () => {
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createDetailSupabase({
        mappingInsertErrorMessage: "Insert failed",
      }) as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(
      createDetailPayload({
        reportSectionIds: ["section-1"],
      }),
    ),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("detail route returns 200 on success", async () => {
  const supabase = createDetailSupabase();
  const deps: DetailDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<DetailDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      supabase as ReturnType<DetailDeps["getSupabaseServiceClient"]>,
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleEvidenceDetailPatch(
    makeJsonRequest(createDetailPayload()),
    makeContext("e-1"),
    deps,
  );
  const payload = (await response.json()) as {
    ok: boolean;
    updatedEvidenceId: string;
    updatedByUserId: string;
  };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.updatedEvidenceId, "e-1");
  assert.equal(payload.updatedByUserId, "user-1");
  assert.equal(supabase.state.updatedPayload?.keywords, "alpha, beta");
});
