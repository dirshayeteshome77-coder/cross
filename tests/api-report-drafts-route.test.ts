import assert from "node:assert/strict";
import test from "node:test";
import { handleReportDraftPost } from "@/app/api/reports/drafts/route";
import { handleReportDraftPatch } from "@/app/api/reports/drafts/[id]/route";

type ReportDraftPostDeps = NonNullable<Parameters<typeof handleReportDraftPost>[1]>;
type ReportDraftPatchDeps = NonNullable<Parameters<typeof handleReportDraftPatch>[2]>;

function createReportDraftBody(overrides?: Record<string, unknown>) {
  return {
    quarter: "Q2",
    year: 2026,
    filtersJson: {
      partnerIds: ["partner-1"],
      themeIds: [],
    },
    contentJson: {
      section1: {
        externalContext: "Context",
      },
    },
    ...(overrides ?? {}),
  };
}

function makeJsonRequest(method: "POST" | "PATCH", body: unknown) {
  return new Request("http://localhost/api/reports/drafts", {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePatchContext(id: string) {
  return {
    params: Promise.resolve({ id }),
  };
}

function createReportDraftSupabase(options?: {
  postErrorMessage?: string;
  patchErrorMessage?: string;
}) {
  return {
    from: () => ({
      insert: () => ({
        select: () => ({
          single: async () => ({
            data: options?.postErrorMessage
              ? null
              : {
                  id: "draft-1",
                  created_at: "2026-03-07T00:00:00.000Z",
                  updated_at: "2026-03-07T00:00:00.000Z",
                },
            error: options?.postErrorMessage
              ? { message: options.postErrorMessage }
              : null,
          }),
        }),
      }),
      update: () => ({
        eq: () => ({
          select: () => ({
            single: async () => ({
              data: options?.patchErrorMessage
                ? null
                : {
                    updated_at: "2026-03-07T01:00:00.000Z",
                  },
              error: options?.patchErrorMessage
                ? { message: options.patchErrorMessage }
                : null,
            }),
          }),
        }),
      }),
    }),
  };
}

test("report draft POST returns auth failure response from dependency", async () => {
  const deps: ReportDraftPostDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<ReportDraftPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPostDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPost(
    makeJsonRequest("POST", createReportDraftBody()),
    deps,
  );

  assert.equal(response.status, 401);
});

test("report draft POST returns 400 for invalid payload", async () => {
  const deps: ReportDraftPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPostDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPost(
    makeJsonRequest("POST", {
      quarter: "Q9",
      year: 2026,
    }),
    deps,
  );

  assert.equal(response.status, 400);
});

test("report draft POST returns 400 for success story content beyond the word limit", async () => {
  const deps: ReportDraftPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPostDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPost(
    makeJsonRequest(
      "POST",
      createReportDraftBody({
        contentJson: {
          section6: {
            primaryStory: {
              title: "Long story",
              narrative: new Array(252).fill("word").join(" "),
              photoEvidenceId: "",
              photoCaption: "",
            },
          },
        },
      }),
    ),
    deps,
  );
  const payload = (await response.json()) as { error: string };

  assert.equal(response.status, 400);
  assert.equal(payload.error, "Success Story must be 250 words or fewer.");
});

test("report draft POST returns 400 when insert fails", async () => {
  const deps: ReportDraftPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase({
        postErrorMessage: "Insert failed",
      }) as ReturnType<ReportDraftPostDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleReportDraftPost(
    makeJsonRequest("POST", createReportDraftBody()),
    deps,
  );

  assert.equal(response.status, 400);
});

test("report draft POST returns 200 on success", async () => {
  const deps: ReportDraftPostDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPostDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPostDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPost(
    makeJsonRequest("POST", createReportDraftBody()),
    deps,
  );
  const payload = (await response.json()) as { ok: boolean; draftId: string };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.draftId, "draft-1");
});

test("report draft PATCH returns auth failure response from dependency", async () => {
  const deps: ReportDraftPatchDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<ReportDraftPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPatchDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPatch(
    makeJsonRequest("PATCH", createReportDraftBody()),
    makePatchContext("draft-1"),
    deps,
  );

  assert.equal(response.status, 401);
});

test("report draft PATCH returns 400 when id is missing", async () => {
  const deps: ReportDraftPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPatchDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPatch(
    makeJsonRequest("PATCH", createReportDraftBody()),
    makePatchContext(""),
    deps,
  );

  assert.equal(response.status, 400);
});

test("report draft PATCH returns 400 for invalid payload", async () => {
  const deps: ReportDraftPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPatchDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPatch(
    makeJsonRequest("PATCH", { quarter: "Q9", year: 2026 }),
    makePatchContext("draft-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("report draft PATCH returns 400 when update fails", async () => {
  const deps: ReportDraftPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase({
        patchErrorMessage: "Update failed",
      }) as ReturnType<ReportDraftPatchDeps["getSupabaseServiceClient"]>,
  };

  const response = await handleReportDraftPatch(
    makeJsonRequest("PATCH", createReportDraftBody()),
    makePatchContext("draft-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("report draft PATCH returns 200 on success", async () => {
  const deps: ReportDraftPatchDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<ReportDraftPatchDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createReportDraftSupabase() as ReturnType<
        ReportDraftPatchDeps["getSupabaseServiceClient"]
      >,
  };

  const response = await handleReportDraftPatch(
    makeJsonRequest("PATCH", createReportDraftBody()),
    makePatchContext("draft-1"),
    deps,
  );
  const payload = (await response.json()) as { ok: boolean; draftId: string };

  assert.equal(response.status, 200);
  assert.equal(payload.ok, true);
  assert.equal(payload.draftId, "draft-1");
});
