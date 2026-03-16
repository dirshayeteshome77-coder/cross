"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import { EVIDENCE_TYPE_OPTIONS } from "@/lib/evidence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type SettingsTableKey =
  | "partners"
  | "themes"
  | "locations"
  | "program_types"
  | "report_sections";

type SettingsRow = {
  id: string;
  name: string;
  active: boolean;
  created_at: string;
  parent_id: string | null;
  sort_order: number | null;
};

type RowDraft = {
  name: string;
  active: boolean;
  parentId: string;
  sortOrder: string;
};

type CreateDraft = {
  name: string;
  parentId: string;
  sortOrder: string;
};

type TaxonomyHealthSummary = Record<SettingsTableKey, number>;

type TableConfig = {
  key: SettingsTableKey;
  label: string;
  singularLabel: string;
  description: string;
  supportsParent: boolean;
  supportsSortOrder: boolean;
};

const TABLE_CONFIGS: TableConfig[] = [
  {
    key: "partners",
    label: "Partners",
    singularLabel: "Partner",
    description: "Manage partner names used for evidence tagging and reporting filters.",
    supportsParent: false,
    supportsSortOrder: false,
  },
  {
    key: "themes",
    label: "Themes",
    singularLabel: "Theme",
    description: "Manage theme values used across upload, library, and report scope.",
    supportsParent: false,
    supportsSortOrder: false,
  },
  {
    key: "locations",
    label: "Locations",
    singularLabel: "Location",
    description: "Manage optional location values and hierarchy with parent locations.",
    supportsParent: true,
    supportsSortOrder: false,
  },
  {
    key: "program_types",
    label: "Program Types",
    singularLabel: "Program Type",
    description: "Manage optional program type values used in tagging and filtering.",
    supportsParent: false,
    supportsSortOrder: false,
  },
  {
    key: "report_sections",
    label: "Report Sections",
    singularLabel: "Report Section",
    description: "Manage report-section taxonomy labels and sort order for mapping.",
    supportsParent: false,
    supportsSortOrder: true,
  },
];

const initialCreateDraft: CreateDraft = {
  name: "",
  parentId: "",
  sortOrder: "",
};

function formatDateTime(value: string) {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function normalizePostgrestError(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }

  return "Unexpected error.";
}

export function SettingsTaxonomyManager() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [selectedTable, setSelectedTable] =
    useState<SettingsTableKey>("partners");
  const [rows, setRows] = useState<SettingsRow[]>([]);
  const [rowDrafts, setRowDrafts] = useState<Record<string, RowDraft>>({});
  const [createDraft, setCreateDraft] = useState<CreateDraft>(initialCreateDraft);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [healthSummary, setHealthSummary] = useState<TaxonomyHealthSummary>({
    partners: 0,
    themes: 0,
    locations: 0,
    program_types: 0,
    report_sections: 0,
  });
  const [healthError, setHealthError] = useState<string | null>(null);

  const selectedConfig = useMemo(
    () => TABLE_CONFIGS.find((config) => config.key === selectedTable)!,
    [selectedTable],
  );
  const activeRowsCount = useMemo(
    () => rows.filter((row) => row.active).length,
    [rows],
  );
  const inactiveRowsCount = rows.length - activeRowsCount;

  const resetCreateDraft = useCallback(
    (nextRowsCount?: number) => {
      setCreateDraft({
        ...initialCreateDraft,
        sortOrder:
          selectedConfig.supportsSortOrder && nextRowsCount
            ? String(nextRowsCount + 1)
            : "",
      });
    },
    [selectedConfig.supportsSortOrder],
  );

  const loadRows = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      let normalizedRows: SettingsRow[] = [];

      if (selectedTable === "locations") {
        const result = await supabase
          .from("locations")
          .select("id, name, active, created_at, parent_id")
          .order("name");

        if (result.error) {
          throw new Error(result.error.message);
        }

        normalizedRows = (result.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          active: row.active,
          created_at: row.created_at,
          parent_id: row.parent_id,
          sort_order: null,
        }));
      } else if (selectedTable === "report_sections") {
        const result = await supabase
          .from("report_sections")
          .select("id, name, active, created_at, sort_order")
          .order("sort_order")
          .order("name");

        if (result.error) {
          throw new Error(result.error.message);
        }

        normalizedRows = (result.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          active: row.active,
          created_at: row.created_at,
          parent_id: null,
          sort_order: row.sort_order,
        }));
      } else {
        const result = await supabase
          .from(selectedTable)
          .select("id, name, active, created_at")
          .order("name");

        if (result.error) {
          throw new Error(result.error.message);
        }

        normalizedRows = (result.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          active: row.active,
          created_at: row.created_at,
          parent_id: null,
          sort_order: null,
        }));
      }

      setRows(normalizedRows);
      setRowDrafts(
        normalizedRows.reduce<Record<string, RowDraft>>((acc, row) => {
          acc[row.id] = {
            name: row.name,
            active: row.active,
            parentId: row.parent_id ?? "",
            sortOrder:
              selectedConfig.supportsSortOrder && row.sort_order !== null
                ? String(row.sort_order)
                : "",
          };

          return acc;
        }, {}),
      );

      resetCreateDraft(normalizedRows.length);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Settings load failed.");
      setRows([]);
      setRowDrafts({});
    } finally {
      setIsLoading(false);
    }
  }, [resetCreateDraft, selectedConfig.supportsSortOrder, selectedTable, supabase]);

  const loadHealthSummary = useCallback(async () => {
    try {
      const results = await Promise.all(
        TABLE_CONFIGS.map(async (config) => {
          const result = await supabase
            .from(config.key)
            .select("id", { count: "exact", head: true })
            .eq("active", true);

          if (result.error) {
            throw new Error(result.error.message);
          }

          return [config.key, result.count ?? 0] as const;
        }),
      );

      setHealthSummary(Object.fromEntries(results) as TaxonomyHealthSummary);
      setHealthError(null);
    } catch (error) {
      setHealthError(
        error instanceof Error
          ? error.message
          : "Taxonomy health summary could not be loaded.",
      );
    }
  }, [supabase]);

  useEffect(() => {
    setSuccessMessage(null);
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    void loadHealthSummary();
  }, [loadHealthSummary]);

  const locationOptions = useMemo(() => {
    if (selectedTable !== "locations") {
      return [];
    }

    return rows;
  }, [rows, selectedTable]);

  const updateRowDraft = <T extends keyof RowDraft>(
    rowId: string,
    key: T,
    value: RowDraft[T],
  ) => {
    setRowDrafts((current) => ({
      ...current,
      [rowId]: {
        ...current[rowId],
        [key]: value,
      },
    }));
  };

  const updateCreateDraft = <T extends keyof CreateDraft>(
    key: T,
    value: CreateDraft[T],
  ) => {
    setCreateDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const parseSortOrder = (value: string) => {
    if (!value.trim()) {
      return 0;
    }

    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new Error("Sort order must be a non-negative integer.");
    }

    return parsed;
  };

  const handleCreate = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const name = createDraft.name.trim();

    if (!name) {
      setErrorMessage(`${selectedConfig.singularLabel} name is required.`);
      return;
    }

    setIsCreating(true);

    try {
      const sortOrderValue = selectedConfig.supportsSortOrder
        ? parseSortOrder(createDraft.sortOrder || String(rows.length + 1))
        : null;

      await authenticatedJsonFetch<{ ok: boolean }>("/api/settings/taxonomy", {
        method: "POST",
        body: {
          table: selectedTable,
          name,
          active: true,
          parentId: selectedConfig.supportsParent ? createDraft.parentId || null : null,
          sortOrder: selectedConfig.supportsSortOrder ? sortOrderValue : null,
        },
      });

      setSuccessMessage(`${selectedConfig.singularLabel} created.`);
      await loadRows();
      await loadHealthSummary();
    } catch (error) {
      setErrorMessage(normalizePostgrestError(error));
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveRow = async (rowId: string) => {
    const draft = rowDrafts[rowId];

    if (!draft) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);

    const name = draft.name.trim();

    if (!name) {
      setErrorMessage(`${selectedConfig.singularLabel} name is required.`);
      return;
    }

    if (selectedTable === "locations" && draft.parentId === rowId) {
      setErrorMessage("A location cannot reference itself as parent.");
      return;
    }

    setSavingRowId(rowId);

    try {
      const sortOrderValue = selectedConfig.supportsSortOrder
        ? parseSortOrder(draft.sortOrder)
        : null;

      await authenticatedJsonFetch<{ ok: boolean }>("/api/settings/taxonomy", {
        method: "PATCH",
        body: {
          table: selectedTable,
          id: rowId,
          name,
          active: draft.active,
          parentId: selectedConfig.supportsParent ? draft.parentId || null : null,
          sortOrder: selectedConfig.supportsSortOrder ? sortOrderValue : null,
        },
      });

      setSuccessMessage(`${selectedConfig.singularLabel} updated.`);
      await loadRows();
      await loadHealthSummary();
    } catch (error) {
      setErrorMessage(normalizePostgrestError(error));
    } finally {
      setSavingRowId(null);
    }
  };

  return (
    <section className="page-card settings-shell">
      <span className="eyebrow">Slice 7</span>
      <h2>Settings</h2>
      <p>
        Manage taxonomy tables used by evidence intake, filtering, verification,
        and report builder scope selection. Deactivation is the safe way to retire
        values that already exist in evidence history.
      </p>

      <section className="settings-health-card">
        <div className="settings-subhead">
          <strong>Taxonomy Health</strong>
          <span>Active rows currently available across the app.</span>
        </div>
        <div className="settings-health-grid">
          {TABLE_CONFIGS.map((config) => (
            <div className="settings-health-pill" key={config.key}>
              <strong>{healthSummary[config.key]}</strong>
              <span>{config.label}</span>
            </div>
          ))}
        </div>
        {healthError ? <p className="helper">{healthError}</p> : null}
      </section>

      <div className="settings-table-picker">
        {TABLE_CONFIGS.map((config) => (
          <button
            className={`settings-table-button ${
              config.key === selectedTable ? "settings-table-button-active" : ""
            }`}
            key={config.key}
            onClick={() => setSelectedTable(config.key)}
            type="button"
          >
            {config.label}
          </button>
        ))}
      </div>

      <div className="settings-subhead">
        <strong>{selectedConfig.label}</strong>
        <span>{selectedConfig.description}</span>
      </div>

      {successMessage ? (
        <div className="upload-alert" role="status">
          <strong>Saved.</strong>
          <span>{successMessage}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Settings action failed.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <section className="settings-create-card">
        <h3>Add {selectedConfig.singularLabel}</h3>

        <div className="settings-grid">
          <div className="field">
            <label htmlFor="settings-create-name">Name</label>
            <input
              id="settings-create-name"
              onChange={(event) => updateCreateDraft("name", event.target.value)}
              placeholder={`New ${selectedConfig.singularLabel.toLowerCase()} name`}
              type="text"
              value={createDraft.name}
            />
          </div>

          {selectedConfig.supportsParent ? (
            <div className="field">
              <label htmlFor="settings-create-parent">Parent Location</label>
              <select
                id="settings-create-parent"
                onChange={(event) => updateCreateDraft("parentId", event.target.value)}
                value={createDraft.parentId}
              >
                <option value="">None</option>
                {locationOptions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {selectedConfig.supportsSortOrder ? (
            <div className="field">
              <label htmlFor="settings-create-sort-order">Sort Order</label>
              <input
                id="settings-create-sort-order"
                min={0}
                onChange={(event) => updateCreateDraft("sortOrder", event.target.value)}
                type="number"
                value={createDraft.sortOrder}
              />
            </div>
          ) : null}
        </div>

        <div className="upload-action-row">
          <button
            className="button-primary"
            disabled={isCreating}
            onClick={() => void handleCreate()}
            type="button"
          >
            {isCreating ? "Creating..." : `Create ${selectedConfig.singularLabel}`}
          </button>
          <button
            className="button-secondary"
            disabled={isLoading}
            onClick={() => void loadRows()}
            type="button"
          >
            Refresh list
          </button>
        </div>
      </section>

      <div className="library-summary-row">
        <span>{rows.length} item(s)</span>
        <span>Active: {activeRowsCount}</span>
        <span>Inactive: {inactiveRowsCount}</span>
      </div>

      {isLoading ? (
        <div className="library-empty-state">Loading settings data...</div>
      ) : null}

      {!isLoading && rows.length === 0 ? (
        <div className="library-empty-state">
          No rows found. Create your first {selectedConfig.singularLabel.toLowerCase()}.
        </div>
      ) : null}

      {!isLoading && rows.length > 0 ? (
        <div className="library-table-wrap">
          <table className="library-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Active</th>
                {selectedConfig.supportsParent ? <th>Parent</th> : null}
                {selectedConfig.supportsSortOrder ? <th>Sort Order</th> : null}
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const draft = rowDrafts[row.id];

                if (!draft) {
                  return null;
                }

                return (
                  <tr key={row.id}>
                    <td>
                      <input
                        className="settings-inline-input"
                        onChange={(event) =>
                          updateRowDraft(row.id, "name", event.target.value)
                        }
                        type="text"
                        value={draft.name}
                      />
                    </td>
                    <td>
                      <label className="settings-checkbox-label">
                        <input
                          checked={draft.active}
                          onChange={(event) =>
                            updateRowDraft(row.id, "active", event.target.checked)
                          }
                          type="checkbox"
                        />
                        <span>{draft.active ? "Active" : "Inactive"}</span>
                      </label>
                    </td>
                    {selectedConfig.supportsParent ? (
                      <td>
                        <select
                          onChange={(event) =>
                            updateRowDraft(row.id, "parentId", event.target.value)
                          }
                          value={draft.parentId}
                        >
                          <option value="">None</option>
                          {locationOptions
                            .filter((option) => option.id !== row.id)
                            .map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.name}
                              </option>
                            ))}
                        </select>
                      </td>
                    ) : null}
                    {selectedConfig.supportsSortOrder ? (
                      <td>
                        <input
                          className="settings-inline-input"
                          min={0}
                          onChange={(event) =>
                            updateRowDraft(row.id, "sortOrder", event.target.value)
                          }
                          type="number"
                          value={draft.sortOrder}
                        />
                      </td>
                    ) : null}
                    <td>{formatDateTime(row.created_at)}</td>
                    <td>
                      <button
                        className="button-secondary settings-save-button"
                        disabled={savingRowId === row.id}
                        onClick={() => void handleSaveRow(row.id)}
                        type="button"
                      >
                        {savingRowId === row.id ? "Saving..." : "Save"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <section className="settings-evidence-card">
        <h3>Evidence Type Reference</h3>
        <p>
          Evidence types are currently fixed by the `evidence_items.evidence_type`
          schema constraint and CROSS upload validation. They are reference-only
          in Settings and are not CRUD-managed here.
        </p>
        <div className="settings-evidence-list">
          {EVIDENCE_TYPE_OPTIONS.map((option) => (
            <div className="settings-evidence-row" key={option.value}>
              <strong>{option.label}</strong>
              <span>
                <code>{option.value}</code>
              </span>
              <span>{option.requiresFile ? "File required" : "No file required"}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
