import assert from "node:assert/strict";
import test from "node:test";
import { handleVerifyPost } from "@/app/api/evidence/[id]/verify/route";

type VerifyDeps = NonNullable<Parameters<typeof handleVerifyPost>[2]>;

function createVerifySupabaseResult(input: {
  data: Array<{ id: string }> | null;
  errorMessage?: string;
}) {
  return {
    from: () => ({
      update: () => ({
        eq: () => ({
          eq: () => ({
            select: async () => ({
              data: input.data,
              error: input.errorMessage ? { message: input.errorMessage } : null,
            }),
          }),
        }),
      }),
    }),
  } as unknown as ReturnType<VerifyDeps["getSupabaseServiceClient"]>;
}

function makeJsonRequest(body: unknown) {
  return new Request("http://localhost/api/evidence/test/verify", {
    method: "POST",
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

test("verify route returns auth failure response from dependency", async () => {
  const deps: VerifyDeps = {
    requireApiUserFn: async () =>
      ({
        response: Response.json({ error: "Missing bearer token." }, { status: 401 }),
      }) as Awaited<ReturnType<VerifyDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () => createVerifySupabaseResult({ data: null }),
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleVerifyPost(makeJsonRequest({}), makeContext("e-1"), deps);
  assert.equal(response.status, 401);
});

test("verify route returns 400 when id is missing", async () => {
  const deps: VerifyDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<VerifyDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () => createVerifySupabaseResult({ data: null }),
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleVerifyPost(makeJsonRequest({}), makeContext(""), deps);
  assert.equal(response.status, 400);
});

test("verify route returns 400 for invalid payload shape", async () => {
  const deps: VerifyDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<VerifyDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () => createVerifySupabaseResult({ data: null }),
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleVerifyPost(
    makeJsonRequest("invalid-payload"),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 400);
});

test("verify route returns 409 when row is not updated", async () => {
  const deps: VerifyDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<VerifyDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () => createVerifySupabaseResult({ data: [] }),
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleVerifyPost(
    makeJsonRequest({ verificationNote: "ok" }),
    makeContext("e-1"),
    deps,
  );

  assert.equal(response.status, 409);
});

test("verify route returns 200 on successful verify", async () => {
  const deps: VerifyDeps = {
    requireApiUserFn: async () =>
      ({ userId: "user-1" }) as Awaited<ReturnType<VerifyDeps["requireApiUserFn"]>>,
    getSupabaseServiceClient: () =>
      createVerifySupabaseResult({
        data: [{ id: "e-1" }],
      }),
    nowIso: () => "2026-03-07T00:00:00.000Z",
  };

  const response = await handleVerifyPost(
    makeJsonRequest({ verificationNote: "ok" }),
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
});
