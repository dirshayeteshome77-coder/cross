"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import { deriveQuarterAndYear } from "@/lib/evidence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  EvidenceItemReportSectionRow,
  EvidenceItemRow,
  LocationRow,
  ProgramTypeRow,
  ReportSectionRow,
  TaxonomyRow,
} from "@/lib/supabase/types";

type EvidenceDetailFormProps = {
  evidenceId: string;
};

type JoinedName = {
  name: string;
};

type EvidenceDetailRow = EvidenceItemRow & {
  partner?: JoinedName | JoinedName[] | null;
  theme?: JoinedName | JoinedName[] | null;
  location?: JoinedName | JoinedName[] | null;
  program_type?: JoinedName | JoinedName[] | null;
};

type TaxonomyState = {
  partners: TaxonomyRow[];
  themes: TaxonomyRow[];
  locations: LocationRow[];
  programTypes: ProgramTypeRow[];
  reportSections: ReportSectionRow[];
};

type FormState = {
  title: string;
  keywords: string;
  notes: string;
  partnerId: string;
  themeId: string;
  locationId: string;
  programTypeId: string;
  eventDate: string;
  verified: boolean;
  verificationNote: string;
  reportSectionIds: string[];
};

const initialTaxonomyState: TaxonomyState = {
  partners: [],
  themes: [],
  locations: [],
  programTypes: [],
  reportSections: [],
};

const initialFormState: FormState = {
  title: "",
  keywords: "",
  notes: "",
  partnerId: "",
  themeId: "",
  locationId: "",
  programTypeId: "",
  eventDate: "",
  verified: false,
  verificationNote: "",
  reportSectionIds: [],
};

function formatDateTime(value: string | null) {
  if (!value) {
    return "Not set";
  }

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

function firstJoinedName(value: JoinedName | JoinedName[] | null | undefined) {
  if (!value) {
    return undefined;
  }

  return Array.isArray(value) ? value[0]?.name : value.name;
}

function sortNamedRowsByName<T extends { name: string }>(rows: T[]) {
  return [...rows].sort((left, right) => left.name.localeCompare(right.name));
}

function sortReportSectionRows(rows: ReportSectionRow[]) {
  return [...rows].sort(
    (left, right) =>
      left.sort_order - right.sort_order || left.name.localeCompare(right.name),
  );
}

function formatTaxonomyOptionLabel(name: string, active: boolean) {
  return active ? name : `${name} (inactive)`;
}

function ensureCurrentTaxonomyRow<
  T extends {
    id: string;
    name: string;
    active: boolean;
    created_at: string;
  },
>(
  rows: T[],
  currentId: string | null | undefined,
  currentName: string | undefined,
  createRow: (id: string, name: string) => T,
) {
  if (!currentId || rows.some((row) => row.id === currentId)) {
    return rows;
  }

  return sortNamedRowsByName([
    ...rows,
    createRow(currentId, currentName?.trim() || "Current value"),
  ]);
}

function formatFileSize(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return "Unknown";
  }

  if (value < 1024) {
    return `${value} B`;
  }

  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function isPreviewableEvidenceFile(detail: EvidenceDetailRow) {
  if (detail.evidence_type === "note") {
    return false;
  }

  const mimeType = detail.file_mime_type?.toLowerCase() ?? "";

  return (
    detail.evidence_type === "photo" ||
    detail.evidence_type === "pdf" ||
    mimeType.startsWith("image/") ||
    mimeType === "application/pdf"
  );
}

function isImageEvidenceFile(detail: EvidenceDetailRow) {
  if (detail.evidence_type === "note") {
    return false;
  }

  const mimeType = detail.file_mime_type?.toLowerCase() ?? "";

  return detail.evidence_type === "photo" || mimeType.startsWith("image/");
}

export function EvidenceDetailForm({ evidenceId }: EvidenceDetailFormProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [detail, setDetail] = useState<EvidenceDetailRow | null>(null);
  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [taxonomyState, setTaxonomyState] = useState<TaxonomyState>(
    initialTaxonomyState,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isPreviewingFile, setIsPreviewingFile] = useState(false);
  const [isOpeningFile, setIsOpeningFile] = useState(false);
  const [isDownloadingFile, setIsDownloadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const quarterPreview = formState.eventDate
    ? deriveQuarterAndYear(formState.eventDate)
    : null;
  const canPreviewFile = detail ? isPreviewableEvidenceFile(detail) : false;
  const showsImagePreview = detail ? isImageEvidenceFile(detail) : false;

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setFileError(null);
    setFilePreviewUrl(null);

    try {
      const [
        detailResult,
        partnersResult,
        themesResult,
        locationsResult,
        programTypesResult,
        reportSectionsResult,
        mappingsResult,
      ] = await Promise.all([
          supabase
            .from("evidence_items")
            .select(
              `
                id,
                title,
                keywords,
                notes,
                partner_id,
                theme_id,
                location_id,
                program_type_id,
                evidence_type,
                event_date,
                quarter,
                year,
                verified,
                verified_at,
                verification_note,
                storage_bucket,
                storage_path,
                original_filename,
                file_mime_type,
                file_size,
                created_at,
                updated_at,
                partner:partners(name),
                theme:themes(name),
                location:locations(name),
                program_type:program_types(name)
              `,
            )
            .eq("id", evidenceId)
            .single(),
          supabase
            .from("partners")
            .select("id, name, active, created_at")
            .eq("active", true)
            .order("name"),
          supabase
            .from("themes")
            .select("id, name, active, created_at")
            .eq("active", true)
            .order("name"),
          supabase
            .from("locations")
            .select("id, name, active, created_at, parent_id")
            .eq("active", true)
            .order("name"),
          supabase
            .from("program_types")
            .select("id, name, active, created_at")
            .eq("active", true)
            .order("name"),
          supabase
            .from("report_sections")
            .select("id, name, active, sort_order, created_at")
            .eq("active", true)
            .order("sort_order")
            .order("name"),
          supabase
            .from("evidence_item_report_sections")
            .select("report_section_id")
            .eq("evidence_item_id", evidenceId),
        ]);

      const queryError =
        detailResult.error ||
        partnersResult.error ||
        themesResult.error ||
        locationsResult.error ||
        programTypesResult.error ||
        reportSectionsResult.error ||
        mappingsResult.error;

      if (queryError) {
        throw new Error(queryError.message);
      }

      const row = detailResult.data as EvidenceDetailRow | null;

      if (!row) {
        throw new Error("Evidence item not found.");
      }

      const mappingRows =
        (mappingsResult.data ?? []) as EvidenceItemReportSectionRow[];
      const activeReportSections = reportSectionsResult.data ?? [];
      const missingMappedSectionIds = mappingRows
        .map((mapping) => mapping.report_section_id)
        .filter(
          (reportSectionId) =>
            !activeReportSections.some((section) => section.id === reportSectionId),
        );
      let mergedReportSections = activeReportSections;

      if (missingMappedSectionIds.length > 0) {
        const inactiveReportSectionsResult = await supabase
          .from("report_sections")
          .select("id, name, active, sort_order, created_at")
          .in("id", missingMappedSectionIds);

        if (inactiveReportSectionsResult.error) {
          throw new Error(inactiveReportSectionsResult.error.message);
        }

        mergedReportSections = sortReportSectionRows([
          ...activeReportSections,
          ...(inactiveReportSectionsResult.data ?? []),
        ]);
      }

      setDetail(row);
      setTaxonomyState({
        partners: ensureCurrentTaxonomyRow(
          partnersResult.data ?? [],
          row.partner_id,
          firstJoinedName(row.partner),
          (id, name) => ({
            id,
            name,
            active: false,
            created_at: row.created_at,
          }),
        ),
        themes: ensureCurrentTaxonomyRow(
          themesResult.data ?? [],
          row.theme_id,
          firstJoinedName(row.theme),
          (id, name) => ({
            id,
            name,
            active: false,
            created_at: row.created_at,
          }),
        ),
        locations: ensureCurrentTaxonomyRow(
          locationsResult.data ?? [],
          row.location_id ?? null,
          firstJoinedName(row.location),
          (id, name) => ({
            id,
            name,
            active: false,
            created_at: row.created_at,
            parent_id: null,
          }),
        ),
        programTypes: ensureCurrentTaxonomyRow(
          programTypesResult.data ?? [],
          row.program_type_id ?? null,
          firstJoinedName(row.program_type),
          (id, name) => ({
            id,
            name,
            active: false,
            created_at: row.created_at,
          }),
        ),
        reportSections: mergedReportSections,
      });

      setFormState({
        title: row.title,
        keywords: row.keywords ?? "",
        notes: row.notes ?? "",
        partnerId: row.partner_id,
        themeId: row.theme_id,
        locationId: row.location_id ?? "",
        programTypeId: row.program_type_id ?? "",
        eventDate: row.event_date,
        verified: row.verified,
        verificationNote: row.verification_note ?? "",
        reportSectionIds: mappingRows.map((mapping) => mapping.report_section_id),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Evidence detail could not load.";
      setLoadError(message);
      setDetail(null);
    } finally {
      setIsLoading(false);
    }
  }, [evidenceId, supabase]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const createSignedFileUrl = useCallback(async () => {
    if (!detail?.storage_bucket || !detail.storage_path) {
      throw new Error("This evidence item has no file stored in Supabase Storage.");
    }

    const { data, error } = await supabase.storage
      .from(detail.storage_bucket)
      .createSignedUrl(detail.storage_path, 3600);

    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? "Signed URL could not be created.");
    }

    return data.signedUrl;
  }, [detail, supabase]);

  const handleInputChange = <T extends keyof FormState>(
    key: T,
    value: FormState[T],
  ) => {
    setFormState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    if (!detail) {
      return;
    }

    setSaveError(null);
    setSaveSuccess(null);
    setFileError(null);

    if (!formState.title.trim()) {
      setSaveError("Title is required.");
      return;
    }

    if (!formState.partnerId) {
      setSaveError("Partner is required.");
      return;
    }

    if (!formState.themeId) {
      setSaveError("Theme is required.");
      return;
    }

    if (!formState.eventDate) {
      setSaveError("Event Date is required.");
      return;
    }

    const { quarter, year } = deriveQuarterAndYear(formState.eventDate);
    const verificationNote = formState.verificationNote.trim() || null;

    setIsSaving(true);

    try {
      await authenticatedJsonFetch<{ ok: boolean }>(
        `/api/evidence/${detail.id}/detail`,
        {
          method: "PATCH",
          body: {
            title: formState.title.trim(),
            keywords: formState.keywords.trim() || null,
            notes: formState.notes.trim() || null,
            partnerId: formState.partnerId,
            themeId: formState.themeId,
            locationId: formState.locationId || null,
            programTypeId: formState.programTypeId || null,
            eventDate: formState.eventDate,
            quarter,
            year,
            verified: formState.verified,
            existingVerifiedAt: detail.verified_at,
            verificationNote,
            reportSectionIds: formState.reportSectionIds,
          },
        },
      );

      setSaveSuccess("Evidence details and report mapping saved.");
      await loadDetail();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Evidence update failed.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReportSectionToggle = (sectionId: string, checked: boolean) => {
    setFormState((current) => {
      const alreadySelected = current.reportSectionIds.includes(sectionId);

      if (checked && !alreadySelected) {
        return {
          ...current,
          reportSectionIds: [...current.reportSectionIds, sectionId],
        };
      }

      if (!checked && alreadySelected) {
        return {
          ...current,
          reportSectionIds: current.reportSectionIds.filter((id) => id !== sectionId),
        };
      }

      return current;
    });
  };

  const handlePreviewFile = async () => {
    if (!detail) {
      return;
    }

    setFileError(null);

    if (!canPreviewFile) {
      setFileError("Inline preview is available only for photo and PDF evidence.");
      return;
    }

    setIsPreviewingFile(true);

    try {
      const signedUrl = await createSignedFileUrl();
      setFilePreviewUrl(signedUrl);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "File preview could not be loaded.";
      setFileError(message);
    } finally {
      setIsPreviewingFile(false);
    }
  };

  const handleOpenFile = async () => {
    if (!detail) {
      return;
    }

    setFileError(null);
    setIsOpeningFile(true);

    try {
      const signedUrl = await createSignedFileUrl();
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "File could not be opened.";
      setFileError(message);
    } finally {
      setIsOpeningFile(false);
    }
  };

  const handleDownloadFile = async () => {
    if (!detail?.storage_bucket || !detail.storage_path) {
      setFileError("This evidence item has no file stored in Supabase Storage.");
      return;
    }

    setFileError(null);
    setIsDownloadingFile(true);

    try {
      const { data, error } = await supabase.storage
        .from(detail.storage_bucket)
        .download(detail.storage_path);

      if (error || !data) {
        throw new Error(error?.message ?? "File could not be downloaded.");
      }

      const objectUrl = URL.createObjectURL(data);
      const anchor = document.createElement("a");

      anchor.href = objectUrl;
      anchor.download = detail.original_filename ?? `evidence-${detail.id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "File could not be downloaded.";
      setFileError(message);
    } finally {
      setIsDownloadingFile(false);
    }
  };

  if (isLoading) {
    return (
      <section className="page-card">
        <span className="eyebrow">Evidence detail</span>
        <h2>Loading evidence...</h2>
      </section>
    );
  }

  if (loadError || !detail) {
    return (
      <section className="page-card">
        <span className="eyebrow">Evidence detail</span>
        <h2>Could not load evidence</h2>
        <p>{loadError ?? "The requested evidence item was not found."}</p>
        <div className="upload-action-row">
          <Link className="button-secondary upload-link-button" href="/app/library">
            Back to Evidence Library
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-card upload-shell">
      <span className="eyebrow">Slice 4</span>
      <h2>Evidence Detail</h2>
      <p>
        Review and update metadata, verification state, and notes for this
        evidence item.
      </p>

      {saveSuccess ? (
        <div className="upload-alert" role="status">
          <strong>Saved.</strong>
          <span>{saveSuccess}</span>
        </div>
      ) : null}

      {saveError ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Save failed.</strong>
          <span>{saveError}</span>
        </div>
      ) : null}

      {fileError ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>File action failed.</strong>
          <span>{fileError}</span>
        </div>
      ) : null}

      <div className="upload-form">
        <div className="upload-grid">
          <div className="field">
            <label htmlFor="detail-title">Title</label>
            <input
              id="detail-title"
              maxLength={160}
              onChange={(event) => handleInputChange("title", event.target.value)}
              type="text"
              value={formState.title}
            />
          </div>

          <div className="field">
            <label htmlFor="detail-keywords">Keywords</label>
            <input
              id="detail-keywords"
              maxLength={200}
              onChange={(event) => handleInputChange("keywords", event.target.value)}
              placeholder="Comma-separated keywords"
              type="text"
              value={formState.keywords}
            />
          </div>

          <div className="field">
            <label htmlFor="detail-event-date">Event Date</label>
            <input
              id="detail-event-date"
              onChange={(event) =>
                handleInputChange("eventDate", event.target.value)
              }
              type="date"
              value={formState.eventDate}
            />
          </div>

          <div className="field">
            <label htmlFor="detail-partner">Partner</label>
            <select
              id="detail-partner"
              onChange={(event) =>
                handleInputChange("partnerId", event.target.value)
              }
              value={formState.partnerId}
            >
              <option value="">Select partner</option>
              {taxonomyState.partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {formatTaxonomyOptionLabel(partner.name, partner.active)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="detail-theme">Theme</label>
            <select
              id="detail-theme"
              onChange={(event) => handleInputChange("themeId", event.target.value)}
              value={formState.themeId}
            >
              <option value="">Select theme</option>
              {taxonomyState.themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {formatTaxonomyOptionLabel(theme.name, theme.active)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="detail-location">Location</label>
            <select
              id="detail-location"
              onChange={(event) =>
                handleInputChange("locationId", event.target.value)
              }
              value={formState.locationId}
            >
              <option value="">Optional</option>
              {taxonomyState.locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {formatTaxonomyOptionLabel(location.name, location.active)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="detail-program-type">Program Type</label>
            <select
              id="detail-program-type"
              onChange={(event) =>
                handleInputChange("programTypeId", event.target.value)
              }
              value={formState.programTypeId}
            >
              <option value="">Optional</option>
              {taxonomyState.programTypes.map((programType) => (
                <option key={programType.id} value={programType.id}>
                  {formatTaxonomyOptionLabel(programType.name, programType.active)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="detail-notes">Narrative Notes</label>
          <textarea
            id="detail-notes"
            onChange={(event) => handleInputChange("notes", event.target.value)}
            rows={4}
            value={formState.notes}
          />
        </div>

        <div className="field">
          <label htmlFor="detail-verified">
            <input
              checked={formState.verified}
              id="detail-verified"
              onChange={(event) =>
                handleInputChange("verified", event.target.checked)
              }
              type="checkbox"
            />{" "}
            Verified by human
          </label>
        </div>

        <div className="field">
          <label htmlFor="detail-verification-note">Verification note</label>
          <textarea
            id="detail-verification-note"
            onChange={(event) =>
              handleInputChange("verificationNote", event.target.value)
            }
            rows={3}
            value={formState.verificationNote}
          />
        </div>

        <fieldset className="mapping-fieldset">
          <legend>Report section mapping</legend>
          {taxonomyState.reportSections.length === 0 ? (
            <p className="helper">
              No active report sections found. Seed `report_sections` in Supabase
              to enable mapping.
            </p>
          ) : (
            <>
              <div className="mapping-grid">
                {taxonomyState.reportSections.map((section) => (
                  <label className="mapping-option" key={section.id}>
                    <input
                      checked={formState.reportSectionIds.includes(section.id)}
                      onChange={(event) =>
                        handleReportSectionToggle(section.id, event.target.checked)
                      }
                      type="checkbox"
                    />
                    <span>
                      {section.sort_order}.{" "}
                      {formatTaxonomyOptionLabel(section.name, section.active)}
                    </span>
                  </label>
                ))}
              </div>
              <p className="helper">
                {formState.reportSectionIds.length} section(s) selected.
              </p>
            </>
          )}
        </fieldset>

        <div className="upload-meta-row">
          <div className="upload-meta-card">
            <h3>Record metadata</h3>
            <p>
              Evidence type: <strong>{detail.evidence_type.toUpperCase()}</strong>
            </p>
            <p>
              Reporting period:{" "}
              <strong>
                {quarterPreview
                  ? `${quarterPreview.quarter} ${quarterPreview.year}`
                  : `${detail.quarter} ${detail.year}`}
              </strong>
            </p>
            <p>Created: {formatDateTime(detail.created_at)}</p>
            <p>Updated: {formatDateTime(detail.updated_at)}</p>
            <p>Verified at: {formatDateTime(detail.verified_at)}</p>
          </div>

          <div className="upload-meta-card">
            <h3>File storage</h3>
            {detail.evidence_type === "note" ? (
              <p>Note evidence has no file in Storage.</p>
            ) : (
              <>
                <p>
                  File: <strong>{detail.original_filename ?? "Unknown file"}</strong>
                </p>
                <p>
                  MIME type: <code>{detail.file_mime_type ?? "Unknown"}</code>
                </p>
                <p>
                  Size: <strong>{formatFileSize(detail.file_size)}</strong>
                </p>
                <p>
                  Bucket: <code>{detail.storage_bucket}</code>
                </p>
                <p>
                  Path: <code>{detail.storage_path}</code>
                </p>
              </>
            )}
          </div>
        </div>

        <div className="upload-action-row">
          <button
            className="button-primary"
            disabled={isSaving}
            onClick={handleSave}
            type="button"
          >
            {isSaving ? "Saving..." : "Save changes"}
          </button>

          <Link className="button-secondary upload-link-button" href="/app/library">
            Back to Evidence Library
          </Link>

          {detail.evidence_type !== "note" && canPreviewFile ? (
            <button
              className="button-secondary"
              disabled={isPreviewingFile}
              onClick={handlePreviewFile}
              type="button"
            >
              {isPreviewingFile ? "Loading preview..." : "Preview file"}
            </button>
          ) : null}

          {detail.evidence_type !== "note" ? (
            <>
              <button
                className="button-secondary"
                disabled={isOpeningFile}
                onClick={handleOpenFile}
                type="button"
              >
                {isOpeningFile ? "Opening file..." : "Open file"}
              </button>
              <button
                className="button-secondary"
                disabled={isDownloadingFile}
                onClick={handleDownloadFile}
                type="button"
              >
                {isDownloadingFile ? "Downloading..." : "Download file"}
              </button>
            </>
          ) : null}
        </div>

        {detail.evidence_type !== "note" ? (
          <section className="upload-meta-card evidence-preview-panel">
            <h3>File preview</h3>
            {canPreviewFile ? (
              filePreviewUrl ? (
                showsImagePreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={detail.title}
                    className="evidence-preview-image"
                    src={filePreviewUrl}
                  />
                ) : (
                  <iframe
                    className="evidence-preview-frame"
                    src={filePreviewUrl}
                    title={`${detail.title} preview`}
                  />
                )
              ) : (
                <p>Choose Preview file to load an inline preview.</p>
              )
            ) : (
              <p>
                Inline preview is available for photo and PDF evidence. Use Open
                file or Download file for this format.
              </p>
            )}
          </section>
        ) : null}
      </div>
    </section>
  );
};
