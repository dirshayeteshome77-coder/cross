import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEvidenceSearchTextQuery,
  rankEvidenceSearchResults,
  scoreEvidenceSearchResult,
  tokenizeEvidenceSearchTerm,
} from "@/lib/evidence-search";

test("buildEvidenceSearchTextQuery returns null for blank input", () => {
  assert.equal(buildEvidenceSearchTextQuery("   "), null);
});

test("buildEvidenceSearchTextQuery normalizes whitespace", () => {
  const query = buildEvidenceSearchTextQuery("  budget   tracking  ");

  assert.equal(query, "budget tracking");
});

test("tokenizeEvidenceSearchTerm strips punctuation into search tokens", () => {
  const tokens = tokenizeEvidenceSearchTerm("budget, tracking (Q1)");

  assert.deepEqual(tokens, ["budget", "tracking", "q1"]);
});

test("scoreEvidenceSearchResult prioritizes exact title matches over weak note hits", () => {
  const exactTitleScore = scoreEvidenceSearchResult(
    {
      title: "Budget Tracking",
      keywords: "finance",
      notes: "Quarter summary",
      verified: false,
    },
    "Budget Tracking",
  );
  const weakNoteScore = scoreEvidenceSearchResult(
    {
      title: "Quarter summary",
      keywords: "",
      notes: "Budget Tracking appeared in a long note",
      verified: true,
    },
    "Budget Tracking",
  );

  assert.equal(exactTitleScore > weakNoteScore, true);
});

test("rankEvidenceSearchResults uses verification as a tie-breaker for similar matches", () => {
  const ranked = rankEvidenceSearchResults(
    [
      {
        id: "2",
        title: "Budget training for Q1",
        keywords: "budget, training",
        notes: "",
        verified: false,
        created_at: "2026-03-01T00:00:00.000Z",
      },
      {
        id: "1",
        title: "Budget training for Q1",
        keywords: "budget, training",
        notes: "",
        verified: true,
        created_at: "2026-02-01T00:00:00.000Z",
      },
    ],
    "budget training",
  );

  assert.deepEqual(
    ranked.map((row) => row.id),
    ["1", "2"],
  );
});
