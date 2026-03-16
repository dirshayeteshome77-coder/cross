import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEvidenceInsertPayload,
  parseEvidenceCreateBody,
  validateEvidenceStorageConsistency,
} from "@/lib/evidence-write";

test("parseEvidenceCreateBody parses valid note payload", () => {
  const parsed = parseEvidenceCreateBody({
    id: "e-1",
    title: "Site visit note",
    keywords: "site visit, field",
    notes: "Captured from field call",
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "note",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: null,
    storagePath: null,
    originalFilename: null,
    fileMimeType: null,
    fileSize: null,
  });

  assert.ok(parsed);
  assert.equal(parsed.id, "e-1");
  assert.equal(parsed.evidenceType, "note");
  assert.equal(parsed.keywords, "site visit, field");
  assert.equal(parsed.storagePath, null);
});

test("parseEvidenceCreateBody rejects invalid evidence type", () => {
  const parsed = parseEvidenceCreateBody({
    id: "e-2",
    title: "Bad payload",
    keywords: null,
    notes: null,
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "pptx",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: null,
    storagePath: null,
    originalFilename: null,
    fileMimeType: null,
    fileSize: null,
  });

  assert.equal(parsed, null);
});

test("validateEvidenceStorageConsistency rejects note with storage metadata", () => {
  const error = validateEvidenceStorageConsistency({
    id: "e-3",
    title: "Invalid note payload",
    keywords: null,
    notes: null,
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "note",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: "evidence",
    storagePath: "evidence/path.txt",
    originalFilename: "path.txt",
    fileMimeType: "text/plain",
    fileSize: 100,
  });

  assert.equal(error, "Note evidence must have null storage metadata.");
});

test("validateEvidenceStorageConsistency rejects file evidence missing metadata", () => {
  const error = validateEvidenceStorageConsistency({
    id: "e-4",
    title: "Invalid file payload",
    keywords: null,
    notes: null,
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "pdf",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: "evidence",
    storagePath: null,
    originalFilename: "doc.pdf",
    fileMimeType: "application/pdf",
    fileSize: 1200,
  });

  assert.equal(error, "File evidence must include storage metadata.");
});

test("buildEvidenceInsertPayload returns note discriminated shape", () => {
  const payload = buildEvidenceInsertPayload({
    id: "e-5",
    title: "Note payload",
    keywords: "keyword-a",
    notes: null,
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "note",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: null,
    storagePath: null,
    originalFilename: null,
    fileMimeType: null,
    fileSize: null,
  });

  assert.equal(payload.evidence_type, "note");
  assert.equal(payload.keywords, "keyword-a");
  assert.equal(payload.storage_bucket, null);
  assert.equal(payload.file_size, null);
});

test("buildEvidenceInsertPayload returns file discriminated shape", () => {
  const payload = buildEvidenceInsertPayload({
    id: "e-6",
    title: "File payload",
    keywords: "budget, review",
    notes: "Attached PDF",
    partnerId: "p-1",
    themeId: "t-1",
    locationId: null,
    programTypeId: null,
    evidenceType: "pdf",
    eventDate: "2026-04-12",
    quarter: "Q1",
    year: 2026,
    storageBucket: "evidence",
    storagePath: "evidence/2026/Q1/p-1/e-6/doc.pdf",
    originalFilename: "doc.pdf",
    fileMimeType: "application/pdf",
    fileSize: 2345,
  });

  assert.equal(payload.evidence_type, "pdf");
  assert.equal(payload.keywords, "budget, review");
  assert.equal(payload.storage_bucket, "evidence");
  assert.equal(payload.file_size, 2345);
});
