type SearchableEvidenceRow = {
  title: string;
  keywords?: string | null;
  notes?: string | null;
  verified?: boolean;
  created_at?: string;
};

const SEARCH_TOKEN_PATTERN = /[\p{L}\p{N}]+/gu;

function normalizeSearchableText(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase() ?? "";
}

function parseSearchTimestamp(value: string | undefined) {
  if (!value) {
    return 0;
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function includesAllTokens(text: string, tokens: string[]) {
  return tokens.length > 0 && tokens.every((token) => text.includes(token));
}

function countTokenMatches(text: string, tokens: string[]) {
  return tokens.reduce(
    (count, token) => (text.includes(token) ? count + 1 : count),
    0,
  );
}

export function normalizeEvidenceSearchTerm(term: string) {
  return term.replace(/\s+/g, " ").trim();
}

export function buildEvidenceSearchTextQuery(term: string) {
  const normalizedTerm = normalizeEvidenceSearchTerm(term);

  if (!normalizedTerm) {
    return null;
  }

  return normalizedTerm;
}

export function tokenizeEvidenceSearchTerm(term: string) {
  const normalizedTerm = normalizeSearchableText(
    normalizeEvidenceSearchTerm(term),
  );

  return normalizedTerm.match(SEARCH_TOKEN_PATTERN) ?? [];
}

export function scoreEvidenceSearchResult(
  row: SearchableEvidenceRow,
  term: string,
) {
  const normalizedTerm = normalizeSearchableText(
    normalizeEvidenceSearchTerm(term),
  );
  const tokens = tokenizeEvidenceSearchTerm(term);

  if (!normalizedTerm || tokens.length === 0) {
    return 0;
  }

  const title = normalizeSearchableText(row.title);
  const keywords = normalizeSearchableText(row.keywords);
  const notes = normalizeSearchableText(row.notes);

  let score = 0;

  if (title === normalizedTerm) {
    score += 1000;
  } else if (title.includes(normalizedTerm)) {
    score += 700;
  }

  if (keywords === normalizedTerm) {
    score += 550;
  } else if (keywords.includes(normalizedTerm)) {
    score += 400;
  }

  if (notes.includes(normalizedTerm)) {
    score += 180;
  }

  if (includesAllTokens(title, tokens)) {
    score += 250;
  }

  if (includesAllTokens(keywords, tokens)) {
    score += 160;
  }

  if (includesAllTokens(notes, tokens)) {
    score += 80;
  }

  score += countTokenMatches(title, tokens) * 50;
  score += countTokenMatches(keywords, tokens) * 30;
  score += countTokenMatches(notes, tokens) * 10;

  if (row.verified) {
    score += 120;
  }

  return score;
}

export function rankEvidenceSearchResults<T extends SearchableEvidenceRow>(
  rows: T[],
  term: string,
) {
  const searchQuery = buildEvidenceSearchTextQuery(term);

  if (!searchQuery) {
    return [...rows];
  }

  return [...rows].sort((left, right) => {
    const scoreDelta =
      scoreEvidenceSearchResult(right, searchQuery) -
      scoreEvidenceSearchResult(left, searchQuery);

    if (scoreDelta !== 0) {
      return scoreDelta;
    }

    const verifiedDelta =
      Number(right.verified ?? false) - Number(left.verified ?? false);

    if (verifiedDelta !== 0) {
      return verifiedDelta;
    }

    const createdAtDelta =
      parseSearchTimestamp(right.created_at) -
      parseSearchTimestamp(left.created_at);

    if (createdAtDelta !== 0) {
      return createdAtDelta;
    }

    return left.title.localeCompare(right.title);
  });
}
