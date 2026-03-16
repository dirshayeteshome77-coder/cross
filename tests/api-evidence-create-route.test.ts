import assert from "node:assert/strict";
import test from "node:test";
import { handleEvidenceCreatePost } from "@/app/api/evidence/create/route";

type EvidenceCreateDeps = NonNullable<Parameters<typeof handleEvidenceCreatePost>[1]>;

function createValidCreateBody(overrides?: Record<string, unknown>) {
  return {
    id: "e-1",
    title: "Evidence title",
    keywords: "alpha, beta",
    notes: "Narrative notes",
    partnerId: "partner-1",
    themeId: "theme-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "note",
    eventDate: "2026-05-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: null,
    storagePath: null,
    originalFilename: null,
    fileMimeType: null,
    fileSize: null,
    ...(overrides ?? {}),
  };
}

function makeJsonRequest(body: unknown) {
  return new Request("http://localhost/api/evidence/create", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makeInvalidJsonRequest() {
  return new Request("http://localhost/api/evidence/create", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: "{",
  });
}

function createEvidenceCreateSupabase(options?: { insertErrorMessage?: string }) {
  const state = {
    insertedPayload: null as Record<string, unknown> | null,
  };

  return {
    state,
    from: (table: string) => {
      if (table !== "evidence_items") {
        throw new Error(`Unexpected table requested: ${table}`);
      }

      return {
        insert: (payload: Record<string, unknown>) => {
          state.insertedPayload = payload;

          return ({
          select: () => ({
            single: async () => ({
              data: options?.insertErrorMessage ? null : { id: "e-1" },
              error: options?.insertErrorMessage
                ? { message: options.insertErrorMessage }
                : null,
            }),
          }),
        })},
      };
    },
  };
}

test("evidence create route returns auth failure response from dependency", async () => {
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createEvidenceCreateSupabase() as ReturnType<
        EvidenceCreateDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleEvidenceCreatePost(
    makeJsonRequest(createValidCreateBody()),
    deps,
  );

  assert.equal(response.status, 401);
});

test("evidence create route returns 400 for invalid JSON body", async () => {
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createEvidenceCreateSupabase() as ReturnType<
        EvidenceCreateDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleEvidenceCreatePost(makeInvalidJsonRequest(), deps);
  assert.equal(response.status, 400);
});

test("evidence create route returns 400 for invalid payload shape", async () => {
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createEvidenceCreateSupabase() as ReturnType<
        EvidenceCreateDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleEvidenceCreatePost(
    makeJsonRequest({
      id: "e-1",
      title: "Missing fields",
    }),
    deps,
  );

  assert.equal(response.status, 400);
});

test("evidence create route returns 400 for storage consistency error", async () => {
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createEvidenceCreateSupabase() as ReturnType<
        EvidenceCreateDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleEvidenceCreatePost(
    makeJsonRequest(
      createValidCreateBody({
        storageBucket: "evidence",
        storagePath: "evidence/path.txt",
        originalFilename: "path.txt",
        fileMimeType: "text/plain",
        fileSize: 100,
      }),
    ),
    deps,
  );

  assert.equal(response.status, 400);
});

test("evidence create route returns 400 when insert fails", async () => {
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createEvidenceCreateSupabase({
        insertErrorMessage: "Insert failed",
      }) as ReturnType<EvidenceCreateDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleEvidenceCreatePost(
    makeJsonRequest(createValidCreateBody()),
    deps,
  );

  assert.equal(response.status, 400);
});

test("evidence create route returns 200 on success", async () => {
  const supabase = createEvidenceCreateSupabase();
  const deps: EvidenceCreateDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<EvidenceCreateDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      supabase as ReturnType<
        EvidenceCreateDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleEvidenceCreatePost(
    makeJsonRequest(createValidCreateBody()),
    deps,
  );
  const payload = (await response.json()) as {
    ok: boolean;
    evidenceId: string;
    createdByUserId: string;
  };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.evidenceId, "e-1");
  assert.equal(payload.createdByUserId, "user-1");
  assert.equal(supabase.state.insertedPayload?.keywords, "alpha, beta");
});
