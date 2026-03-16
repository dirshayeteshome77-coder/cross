export type EvidenceVerifyBody = {
  verificationNote: string | null;
};

function toNullableTrimmedString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseEvidenceVerifyBody(payload: unknown): EvidenceVerifyBody | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;

  return {
    verificationNote: toNullableTrimmedString(record.verificationNote),
  };
}
