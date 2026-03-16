import assert from "node:assert/strict";
import test from "node:test";
import { extractBearerToken } from "@/app/api/_utils/auth";

test("extractBearerToken returns token for valid header", () => {
  const token = extractBearerToken("Bearer abc123");
  assert.equal(token, "abc123");
});

test("extractBearerToken trims token value", () => {
  const token = extractBearerToken("Bearer   token-value   ");
  assert.equal(token, "token-value");
});

test("extractBearerToken returns null for missing header", () => {
  const token = extractBearerToken(null);
  assert.equal(token, null);
});

test("extractBearerToken returns null for invalid prefix", () => {
  const token = extractBearerToken("Token abc123");
  assert.equal(token, null);
});

test("extractBearerToken returns null for empty bearer value", () => {
  const token = extractBearerToken("Bearer   ");
  assert.equal(token, null);
});
