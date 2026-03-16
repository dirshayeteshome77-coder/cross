import assert from "node:assert/strict";
import test from "node:test";
import { parseEvidenceVerifyBody } from "@/lib/evidence-verify-write";

test("parseEvidenceVerifyBody parses and trims note", () => {
  const parsed = parseEvidenceVerifyBody({
    verificationNote: "  reviewed and approved  ",
  });

  assert.ok(parsed);
  assert.equal(parsed.verificationNote, "reviewed and approved");
});

test("parseEvidenceVerifyBody returns null note for missing value", () => {
  const parsed = parseEvidenceVerifyBody({});

  assert.ok(parsed);
  assert.equal(parsed.verificationNote, null);
});

test("parseEvidenceVerifyBody rejects non-object payload", () => {
  const parsed = parseEvidenceVerifyBody("invalid");

  assert.equal(parsed, null);
});
