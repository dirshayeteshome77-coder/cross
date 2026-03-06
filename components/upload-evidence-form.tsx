"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  buildEvidenceStoragePath,
  deriveQuarterAndYear,
  EVIDENCE_BUCKET,
  EVIDENCE_TYPE_OPTIONS,
  validateFileForEvidenceType,
} from "@/lib/evidence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  EvidenceItemInsertPayload,
  EvidenceType,
  LocationRow,
  ProgramTypeRow,
  TaxonomyRow,
} from "@/lib/supabase/types";

type UploadFormState = {
  title: string;
  partnerId: string;
  themeId: string;
  locationId: string;
  programTypeId: string;
  evidenceType: EvidenceType;
  eventDate: string;
  notes: string;
};

type LoadState = {
  isLoading: boolean;
  error: string | null;
  partners: TaxonomyRow[];
  themes: TaxonomyRow[];
  locations: LocationRow[];
  programTypes: ProgramTypeRow[];
};

type SuccessState = {
  evidenceId: string;
  quarter: string;
  year: number;
};

const initialFormState: UploadFormState = {
  title: "",
  partnerId: "",
  themeId: "",
  locationId: "",
  programTypeId: "",
  evidenceType: "photo",
  eventDate: "",
  notes: "",
};

export function UploadEvidenceForm() {
  const [formState, setFormState] = useState<UploadFormState>(initialFormState);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>({
    isLoading: true,
    error: null,
    partners: [],
    themes: [],
    locations: [],
    programTypes: [],
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successState, setSuccessState] = useState<SuccessState | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadTaxonomies() {
      setLoadState((current) => ({
        ...current,
        isLoading: true,
        error: null,
      }));

      try {
        const supabase = getSupabaseBrowserClient();
        const [partnersResult, themesResult, locationsResult, programTypesResult] =
          await Promise.all([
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
          ]);

        const queryError =
          partnersResult.error ||
          themesResult.error ||
          locationsResult.error ||
          programTypesResult.error;

        if (queryError) {
          throw new Error(queryError.message);
        }

        if (!isActive) {
          return;
        }

        setLoadState({
          isLoading: false,
          error: null,
          partners: partnersResult.data ?? [],
          themes: themesResult.data ?? [],
          locations: locationsResult.data ?? [],
          programTypes: programTypesResult.data ?? [],
        });
      } catch (error) {
        if (!isActive) {
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : "CROSS could not load taxonomy lists from Supabase.";

        setLoadState({
          isLoading: false,
          error: message,
          partners: [],
          themes: [],
          locations: [],
          programTypes: [],
        });
      }
    }

    void loadTaxonomies();

    return () => {
      isActive = false;
    };
  }, []);

  const selectedPartner =
    loadState.partners.find((partner) => partner.id === formState.partnerId) ??
    null;

  const seedDataMissing =
    !loadState.isLoading &&
    (loadState.partners.length === 0 || loadState.themes.length === 0);

  const isSubmitDisabled =
    isSubmitting || loadState.isLoading || !!loadState.error || seedDataMissing;

  const quarterPreview = formState.eventDate
    ? deriveQuarterAndYear(formState.eventDate)
    : null;

  const currentFileAccept =
    EVIDENCE_TYPE_OPTIONS.find(
      (option) => option.value === formState.evidenceType,
    )?.accept ?? "";

  const handleInputChange = <T extends keyof UploadFormState>(
    key: T,
    value: UploadFormState[T],
  ) => {
    setFormState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const resetForAnotherUpload = () => {
    setFormState(initialFormState);
    setSelectedFile(null);
    setSubmitError(null);
    setSuccessState(null);
    setFileInputKey((current) => current + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSuccessState(null);

    if (seedDataMissing) {
      setSubmitError(
        "No Partners/Themes found. Add seed rows in Supabase (or use Settings in Slice 7).",
      );
      return;
    }

    const fileValidationError = validateFileForEvidenceType(
      selectedFile,
      formState.evidenceType,
    );

    if (fileValidationError) {
      setSubmitError(fileValidationError);
      return;
    }

    const file = selectedFile;

    if (!file) {
      setSubmitError("A file is required for this evidence type.");
      return;
    }

    if (!selectedPartner) {
      setSubmitError("Select a valid Partner before uploading.");
      return;
    }

    const evidenceId = crypto.randomUUID();
    const { quarter, year } = deriveQuarterAndYear(formState.eventDate);
    const storagePath = buildEvidenceStoragePath({
      evidenceId,
      year,
      quarter,
      partnerName: selectedPartner.name,
      fileName: file.name,
    });

    const payload: EvidenceItemInsertPayload = {
      id: evidenceId,
      title: formState.title.trim(),
      notes: formState.notes.trim() || null,
      partner_id: formState.partnerId,
      theme_id: formState.themeId,
      location_id: formState.locationId || null,
      program_type_id: formState.programTypeId || null,
      evidence_type: formState.evidenceType,
      event_date: formState.eventDate,
      quarter,
      year,
      verified: false,
      storage_bucket: EVIDENCE_BUCKET,
      storage_path: storagePath,
      original_filename: file.name,
      file_mime_type: file.type || "application/octet-stream",
      file_size: file.size,
    };

    setIsSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const uploadResult = await supabase.storage
        .from(EVIDENCE_BUCKET)
        .upload(storagePath, file, {
          cacheControl: "3600",
          contentType: payload.file_mime_type,
          upsert: false,
        });

      if (uploadResult.error) {
        throw new Error(
          `Storage upload failed: ${uploadResult.error.message}. No database row was created.`,
        );
      }

      const insertResult = await supabase
        .from("evidence_items")
        .insert(payload)
        .select("id")
        .single();

      if (insertResult.error) {
        const cleanupResult = await supabase.storage
          .from(EVIDENCE_BUCKET)
          .remove([storagePath]);

        const cleanupNote = cleanupResult.error
          ? ` Cleanup also failed, so the uploaded file may still exist at ${storagePath}.`
          : " The uploaded file was removed after the insert failed.";

        throw new Error(
          `Database insert failed: ${insertResult.error.message}.${cleanupNote}`,
        );
      }

      resetForAnotherUpload();
      setSuccessState({
        evidenceId: insertResult.data.id,
        quarter,
        year,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Evidence upload failed unexpectedly.";

      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successState) {
    return (
      <section className="page-card upload-shell">
        <span className="eyebrow">Upload complete</span>
        <h2>Evidence saved</h2>
        <p>
          The file upload and `evidence_items` insert both completed. The new
          evidence record is ready for later library and verification work.
        </p>

        <div className="upload-success-card">
          <div className="upload-success-row">
            <span>Evidence ID</span>
            <code>{successState.evidenceId}</code>
          </div>
          <div className="upload-success-row">
            <span>Quarter</span>
            <strong>
              {successState.quarter} {successState.year}
            </strong>
          </div>
        </div>

        <div className="upload-action-row">
          <button
            className="button-primary"
            onClick={resetForAnotherUpload}
            type="button"
          >
            Upload another
          </button>
          <Link className="button-secondary upload-link-button" href="/app/library">
            Go to Evidence Library
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-card upload-shell">
      <span className="eyebrow">Slice 2</span>
      <h2>Upload Evidence</h2>
      <p>
        Capture a file-backed evidence item, tag the required metadata, and save
        both the file and record into Supabase using the approved CROSS data
        model.
      </p>

      {loadState.error ? (
        <div className="upload-alert upload-alert-error" role="alert">
          <strong>Supabase setup issue.</strong>
          <span>{loadState.error}</span>
          <Link href="/docs/20_SLICE_02_SETUP.md">Open docs/20_SLICE_02_SETUP.md</Link>
        </div>
      ) : null}

      {seedDataMissing ? (
        <div className="upload-alert upload-alert-warning" role="alert">
          <strong>
            No Partners/Themes found. Add seed rows in Supabase (or use Settings
            in Slice 7).
          </strong>
          <Link href="/docs/20_SLICE_02_SETUP.md">How to fix</Link>
        </div>
      ) : null}

      <form className="upload-form" onSubmit={handleSubmit}>
        <div className="upload-grid">
          <div className="field">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              maxLength={160}
              onChange={(event) => handleInputChange("title", event.target.value)}
              placeholder="Short evidence title"
              required
              type="text"
              value={formState.title}
            />
          </div>

          <div className="field">
            <label htmlFor="eventDate">Event Date</label>
            <input
              id="eventDate"
              onChange={(event) =>
                handleInputChange("eventDate", event.target.value)
              }
              required
              type="date"
              value={formState.eventDate}
            />
          </div>

          <div className="field">
            <label htmlFor="partnerId">Partner</label>
            <select
              id="partnerId"
              onChange={(event) =>
                handleInputChange("partnerId", event.target.value)
              }
              required
              value={formState.partnerId}
            >
              <option value="">Select a partner</option>
              {loadState.partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="themeId">Theme</label>
            <select
              id="themeId"
              onChange={(event) => handleInputChange("themeId", event.target.value)}
              required
              value={formState.themeId}
            >
              <option value="">Select a theme</option>
              {loadState.themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="evidenceType">Evidence Type</label>
            <select
              id="evidenceType"
              onChange={(event) =>
                handleInputChange(
                  "evidenceType",
                  event.target.value as EvidenceType,
                )
              }
              required
              value={formState.evidenceType}
            >
              {EVIDENCE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="fileUpload">File</label>
            <input
              accept={currentFileAccept}
              id="fileUpload"
              key={fileInputKey}
              onChange={(event) =>
                setSelectedFile(event.target.files?.[0] ?? null)
              }
              required
              type="file"
            />
          </div>

          <div className="field">
            <label htmlFor="locationId">Location</label>
            <select
              id="locationId"
              onChange={(event) =>
                handleInputChange("locationId", event.target.value)
              }
              value={formState.locationId}
            >
              <option value="">Optional</option>
              {loadState.locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="programTypeId">Program Type</label>
            <select
              id="programTypeId"
              onChange={(event) =>
                handleInputChange("programTypeId", event.target.value)
              }
              value={formState.programTypeId}
            >
              <option value="">Optional</option>
              {loadState.programTypes.map((programType) => (
                <option key={programType.id} value={programType.id}>
                  {programType.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="notes">Narrative Notes</label>
          <textarea
            id="notes"
            onChange={(event) => handleInputChange("notes", event.target.value)}
            placeholder="Add context that will help later reporting and verification."
            rows={5}
            value={formState.notes}
          />
        </div>

        <div className="upload-meta-row">
          <div className="upload-meta-card">
            <h3>Derived quarter</h3>
            <p>
              {quarterPreview
                ? `${quarterPreview.quarter} ${quarterPreview.year}`
                : "Select an event date to derive quarter and year."}
            </p>
            <p>
              CROSS reporting quarters: Q1 Apr-Jun, Q2 Jul-Sep, Q3 Oct-Dec, Q4
              Jan-Mar and belongs to the previous reporting year.
            </p>
          </div>

          <div className="upload-meta-card">
            <h3>Storage bucket</h3>
            <p>
              Files upload to <code>{EVIDENCE_BUCKET}</code> using the required
              `evidence/YYYY/Q#/partner_slug/evidence_id/file` path pattern.
            </p>
          </div>
        </div>

        {selectedFile ? (
          <div className="upload-file-summary">
            <strong>Selected file</strong>
            <span>{selectedFile.name}</span>
            <span>{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
          </div>
        ) : null}

        {submitError ? (
          <div className="upload-alert upload-alert-error" role="alert">
            <strong>Upload failed.</strong>
            <span>{submitError}</span>
          </div>
        ) : null}

        <div className="upload-action-row">
          <button
            className="button-primary"
            disabled={isSubmitDisabled}
            type="submit"
          >
            {isSubmitting ? "Uploading..." : "Save evidence"}
          </button>
          <button
            className="button-secondary"
            disabled={isSubmitting}
            onClick={resetForAnotherUpload}
            type="button"
          >
            Reset form
          </button>
        </div>
      </form>
    </section>
  );
}
