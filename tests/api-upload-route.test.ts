import assert from "node:assert/strict";
import test from "node:test";
import { handleEvidenceUploadPost } from "@/app/api/evidence/upload/route";

type UploadDeps = NonNullable<Parameters<typeof handleEvidenceUploadPost>[1]>;

function createUploadFormData(overrides?: {
  evidenceType?: string;
  eventDate?: string;
  includeFile?: boolean;
  keywords?: string;
}) {
  const formData = new FormData();
  formData.set("id", "e-1");
  formData.set("title", "Evidence title");
  formData.set("keywords", overrides?.keywords ?? "alpha, beta");
  formData.set("notes", "Evidence notes");
  formData.set("partnerId", "partner-1");
  formData.set("themeId", "theme-1");
  formData.set("locationId", "");
  formData.set("programTypeId", "");
  formData.set("eventDate", overrides?.eventDate ?? "2026-05-12");
  formData.set("evidenceType", overrides?.evidenceType ?? "note");

  if (overrides?.includeFile) {
    formData.set(
      "file",
      new File(["fake-binary-content"], "evidence.pdf", {
        type: "application/pdf",
      }),
    );
  }

  return formData;
}

function makeMultipartRequest(formData: FormData) {
  return new Request("http://localhost/api/evidence/upload", {
    method: "POST",
    body: formData,
  });
}

function createUploadSupabase(options?: {
  partnerName?: string | null;
  partnerErrorMessage?: string;
  insertErrorMessage?: string;
  uploadErrorMessage?: string;
}) {
  let removeCalls = 0;
  let insertedPayload: Record<string, unknown> | null = null;

  const client = {
    from: (table: string) => {
      if (table === "partners") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data:
                  options?.partnerErrorMessage || options?.partnerName === null
                    ? null
                    : { name: options?.partnerName ?? "Partner Name" },
                error: options?.partnerErrorMessage
                  ? { message: options.partnerErrorMessage }
                  : null,
              }),
            }),
          }),
        };
      }

      if (table === "evidence_items") {
        return {
          insert: (payload: Record<string, unknown>) => {
            insertedPayload = payload;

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
      }

      throw new Error(`Unexpected table requested: ${table}`);
    },
    storage: {
      from: () => ({
        upload: async () => ({
          error: options?.uploadErrorMessage
            ? { message: options.uploadErrorMessage }
            : null,
        }),
        remove: async () => {
          removeCalls += 1;
          return { error: null };
        },
      }),
    },
  };

  return {
    client: client as unknown as ReturnType<UploadDeps["getSupabaseServiceClient"]>,
    getRemoveCalls: () => removeCalls,
    getInsertedPayload: () => insertedPayload,
  };
}

test("upload route returns auth failure response from dependency", async () => {
  const deps: UploadDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<UploadDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createUploadSupabase().client as ReturnType<UploadDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleEvidenceUploadPost(
    makeMultipartRequest(createUploadFormData()),
    deps,
  );

  assert.equal(response.status, 401);
});

test("upload route blocks note evidence when file is attached", async () => {
  let serviceClientCalled = false;

  const deps: UploadDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<UploadDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () => {
      serviceClientCalled = true;
      return createUploadSupabase().client as ReturnType<
        UploadDeps["getSupabaseServiceClient"]
      >;
    },
  };

  const response = await handleEvidenceUploadPost(
    makeMultipartRequest(
      createUploadFormData({
        evidenceType: "note",
        includeFile: true,
      }),
    ),
    deps,
  );

  assert.equal(response.status, 400);
  assert.equal(serviceClientCalled, false);
});

test("upload route returns 400 when partner cannot be resolved", async () => {
  const deps: UploadDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<UploadDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createUploadSupabase({
        partnerErrorMessage: "Partner missing",
      }).client as ReturnType<UploadDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleEvidenceUploadPost(
    makeMultipartRequest(createUploadFormData()),
    deps,
  );

  assert.equal(response.status, 400);
});

test("upload route returns 200 for successful note evidence", async () => {
  const supabase = createUploadSupabase({
    partnerName: "Partner Name",
  });
  const deps: UploadDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<UploadDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      supabase.client as ReturnType<UploadDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleEvidenceUploadPost(
    makeMultipartRequest(createUploadFormData()),
    deps,
  );
  const payload = (await response.json()) as {
    ok: boolean;
    evidenceId: string;
    quarter: string;
    year: number;
    evidenceType: string;
  };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.evidenceId, "e-1");
  assert.equal(payload.quarter, "Q1");
  assert.equal(payload.year, 2026);
  assert.equal(payload.evidenceType, "note");
  assert.equal(supabase.getInsertedPayload()?.keywords, "alpha, beta");
});

test("upload route cleans up storage object when file insert fails", async () => {
  const supabase = createUploadSupabase({
    partnerName: "Partner Name",
    insertErrorMessage: "Insert failed",
  });

  const deps: UploadDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<UploadDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      supabase.client as ReturnType<UploadDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleEvidenceUploadPost(
    makeMultipartRequest(
      createUploadFormData({
        evidenceType: "pdf",
        includeFile: true,
      }),
    ),
    deps,
  );

  assert.equal(response.status, 400);
  assert.equal(supabase.getRemoveCalls(), 1);
});
