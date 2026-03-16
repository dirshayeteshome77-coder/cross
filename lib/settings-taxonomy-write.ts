export const SETTINGS_TABLE_KEYS = [
  "partners",
  "themes",
  "locations",
  "program_types",
  "report_sections",
] as const;

export type SettingsTableKey = (typeof SETTINGS_TABLE_KEYS)[number];

export type SettingsCreatePayload = {
  table: SettingsTableKey;
  name: string;
  parentId?: string | null;
  sortOrder?: number | null;
  active?: boolean;
};

export type SettingsUpdatePayload = {
  table: SettingsTableKey;
  id: string;
  name: string;
  active: boolean;
  parentId?: string | null;
  sortOrder?: number | null;
};

export type SettingsValidationRow = {
  id: string;
  name: string;
  active: boolean;
  parent_id?: string | null;
};

const UNIQUE_NAME_SETTINGS_TABLES: SettingsTableKey[] = [
  "partners",
  "themes",
  "program_types",
  "report_sections",
];

const REQUIRED_ACTIVE_SETTINGS_TABLES: SettingsTableKey[] = [
  "partners",
  "themes",
  "report_sections",
];

export function isSettingsTableKey(value: unknown): value is SettingsTableKey {
  return (
    typeof value === "string" &&
    SETTINGS_TABLE_KEYS.includes(value as SettingsTableKey)
  );
}

export function asNullableTrimmedString(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseSortOrder(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }

  return value;
}

export function normalizeSettingsName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function getSettingsSingularLabel(table: SettingsTableKey) {
  if (table === "program_types") {
    return "Program Type";
  }

  if (table === "report_sections") {
    return "Report Section";
  }

  return table.slice(0, -1).replace(/^./, (letter) => letter.toUpperCase());
}

export function parseSettingsCreatePayload(
  payload: unknown,
): SettingsCreatePayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;

  if (!isSettingsTableKey(record.table) || typeof record.name !== "string") {
    return null;
  }

  const name = record.name.trim();

  if (!name) {
    return null;
  }

  return {
    table: record.table,
    name,
    parentId: asNullableTrimmedString(record.parentId),
    sortOrder: parseSortOrder(record.sortOrder),
    active: typeof record.active === "boolean" ? record.active : true,
  };
}

export function parseSettingsUpdatePayload(
  payload: unknown,
): SettingsUpdatePayload | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;

  if (
    !isSettingsTableKey(record.table) ||
    typeof record.id !== "string" ||
    typeof record.name !== "string" ||
    typeof record.active !== "boolean"
  ) {
    return null;
  }

  const id = record.id.trim();
  const name = record.name.trim();

  if (!id || !name) {
    return null;
  }

  return {
    table: record.table,
    id,
    name,
    active: record.active,
    parentId: asNullableTrimmedString(record.parentId),
    sortOrder: parseSortOrder(record.sortOrder),
  };
}

export function validateSettingsPayloadForTable(
  payload: SettingsCreatePayload | SettingsUpdatePayload,
) {
  if (payload.table !== "locations" && payload.parentId) {
    return "Parent location is only valid for locations.";
  }

  if (payload.table === "locations" && payload.parentId && "id" in payload) {
    if (payload.parentId === payload.id) {
      return "A location cannot reference itself as parent.";
    }
  }

  if (payload.table !== "report_sections" && payload.sortOrder !== null) {
    return "Sort order is only valid for report sections.";
  }

  if (payload.table === "report_sections" && payload.sortOrder === null) {
    return "Sort order is required for report sections.";
  }

  return null;
}

export function validateSettingsRowsForPayload(
  payload: SettingsCreatePayload | SettingsUpdatePayload,
  rows: SettingsValidationRow[],
) {
  if (UNIQUE_NAME_SETTINGS_TABLES.includes(payload.table)) {
    const normalizedName = normalizeSettingsName(payload.name);
    const duplicate = rows.find(
      (row) =>
        normalizeSettingsName(row.name) === normalizedName &&
        (!("id" in payload) || row.id !== payload.id),
    );

    if (duplicate) {
      return `${getSettingsSingularLabel(payload.table)} "${payload.name}" already exists.`;
    }
  }

  if (payload.table === "locations" && payload.parentId) {
    const parent = rows.find((row) => row.id === payload.parentId);

    if (!parent) {
      return "Selected parent location could not be found.";
    }

    if ("id" in payload) {
      const rowsById = new Map(rows.map((row) => [row.id, row] as const));
      const visited = new Set<string>();
      let currentId: string | null = payload.parentId;

      while (currentId) {
        if (currentId === payload.id) {
          return "A location cannot reference one of its descendants as parent.";
        }

        if (visited.has(currentId)) {
          return "Location hierarchy contains a cycle and must be corrected.";
        }

        visited.add(currentId);
        currentId = rowsById.get(currentId)?.parent_id ?? null;
      }
    }
  }

  if (
    "id" in payload &&
    REQUIRED_ACTIVE_SETTINGS_TABLES.includes(payload.table) &&
    !payload.active
  ) {
    const currentRow = rows.find((row) => row.id === payload.id);
    const activeCount = rows.filter((row) => row.active).length;

    if (currentRow?.active && activeCount <= 1) {
      return `At least one active ${getSettingsSingularLabel(payload.table).toLocaleLowerCase()} is required.`;
    }
  }

  return null;
}
