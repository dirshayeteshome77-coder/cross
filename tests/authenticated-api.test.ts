import assert from "node:assert/strict";
import test from "node:test";
import { normalizeApiErrorMessage } from "@/lib/authenticated-api";

test("normalizeApiErrorMessage maps expired session errors to a sign-in prompt", () => {
  const message = normalizeApiErrorMessage("JWT expired", 401);

  assert.equal(message, "Your session is missing or expired. Sign in again.");
});

test("normalizeApiErrorMessage maps duplicate key errors to a user-friendly message", () => {
  const message = normalizeApiErrorMessage(
    'duplicate key value violates unique constraint "partners_name_key"',
    400,
  );

  assert.equal(
    message,
    "That item already exists. Rename it or update the existing record.",
  );
});

test("normalizeApiErrorMessage preserves clear validation text for bad requests", () => {
  const message = normalizeApiErrorMessage("Partner is required.", 400);

  assert.equal(message, "Partner is required.");
});
