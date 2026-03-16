import assert from "node:assert/strict";
import test from "node:test";
import {
  SETTINGS_TABLE_KEYS,
  validateSettingsRowsForPayload,
  parseSettingsCreatePayload,
  parseSettingsUpdatePayload,
  validateSettingsPayloadForTable,
} from "@/lib/settings-taxonomy-write";

test("SETTINGS_TABLE_KEYS stays limited to the spec-managed taxonomy tables", () => {
  assert.deepEqual(SETTINGS_TABLE_KEYS, [
    "partners",
    "themes",
    "locations",
    "program_types",
    "report_sections",
  ]);
  assert.equal(SETTINGS_TABLE_KEYS.includes("evidence_types" as never), false);
});

test("parseSettingsCreatePayload parses minimal valid payload", () => {
  const parsed = parseSettingsCreatePayload({
    table: "partners",
    name: " Partner A ",
  });

  assert.ok(parsed);
  assert.equal(parsed.table, "partners");
  assert.equal(parsed.name, "Partner A");
  assert.equal(parsed.active, true);
});

test("parseSettingsCreatePayload rejects unknown table", () => {
  const parsed = parseSettingsCreatePayload({
    table: "evidence_types",
    name: "Name",
  });

  assert.equal(parsed, null);
});

test("parseSettingsUpdatePayload parses valid payload", () => {
  const parsed = parseSettingsUpdatePayload({
    table: "themes",
    id: " theme-1 ",
    name: " Theme A ",
    active: false,
  });

  assert.ok(parsed);
  assert.equal(parsed.table, "themes");
  assert.equal(parsed.id, "theme-1");
  assert.equal(parsed.name, "Theme A");
  assert.equal(parsed.active, false);
});

test("parseSettingsUpdatePayload rejects missing active flag", () => {
  const parsed = parseSettingsUpdatePayload({
    table: "themes",
    id: "theme-1",
    name: "Theme A",
  });

  assert.equal(parsed, null);
});

test("validateSettingsPayloadForTable blocks parentId on non-locations", () => {
  const error = validateSettingsPayloadForTable({
    table: "partners",
    name: "Partner A",
    parentId: "location-1",
  });

  assert.equal(error, "Parent location is only valid for locations.");
});

test("validateSettingsPayloadForTable blocks location self-parent", () => {
  const error = validateSettingsPayloadForTable({
    table: "locations",
    id: "location-1",
    name: "Location A",
    active: true,
    parentId: "location-1",
  });

  assert.equal(error, "A location cannot reference itself as parent.");
});

test("validateSettingsPayloadForTable blocks sort order for non-report sections", () => {
  const error = validateSettingsPayloadForTable({
    table: "themes",
    id: "theme-1",
    name: "Theme A",
    active: true,
    sortOrder: 3,
  });

  assert.equal(error, "Sort order is only valid for report sections.");
});

test("validateSettingsPayloadForTable requires sort order for report sections", () => {
  const error = validateSettingsPayloadForTable({
    table: "report_sections",
    id: "section-1",
    name: "Section 1",
    active: true,
    sortOrder: null,
  });

  assert.equal(error, "Sort order is required for report sections.");
});

test("validateSettingsRowsForPayload blocks duplicate unique taxonomy names", () => {
  const error = validateSettingsRowsForPayload(
    {
      table: "partners",
      name: "partner a",
    },
    [
      {
        id: "partner-1",
        name: "Partner A",
        active: true,
      },
    ],
  );

  assert.equal(error, 'Partner "partner a" already exists.');
});

test("validateSettingsRowsForPayload blocks missing parent locations", () => {
  const error = validateSettingsRowsForPayload(
    {
      table: "locations",
      id: "location-1",
      name: "Location A",
      active: true,
      parentId: "missing-location",
    },
    [
      {
        id: "location-1",
        name: "Location A",
        active: true,
        parent_id: null,
      },
    ],
  );

  assert.equal(error, "Selected parent location could not be found.");
});

test("validateSettingsRowsForPayload blocks descendant location cycles", () => {
  const error = validateSettingsRowsForPayload(
    {
      table: "locations",
      id: "location-1",
      name: "Location A",
      active: true,
      parentId: "location-2",
    },
    [
      {
        id: "location-1",
        name: "Location A",
        active: true,
        parent_id: null,
      },
      {
        id: "location-2",
        name: "Location B",
        active: true,
        parent_id: "location-1",
      },
    ],
  );

  assert.equal(
    error,
    "A location cannot reference one of its descendants as parent.",
  );
});

test("validateSettingsRowsForPayload blocks deactivating the last active required taxonomy row", () => {
  const error = validateSettingsRowsForPayload(
    {
      table: "themes",
      id: "theme-1",
      name: "Theme A",
      active: false,
    },
    [
      {
        id: "theme-1",
        name: "Theme A",
        active: true,
      },
    ],
  );

  assert.equal(error, "At least one active theme is required.");
});
