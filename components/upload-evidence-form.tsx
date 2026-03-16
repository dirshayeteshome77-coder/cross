"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authenticatedJsonFetch } from "@/lib/authenticated-api";
import {
  deriveQuarterAndYear,
  EVIDENCE_BUCKET,
  EVIDENCE_TYPE_OPTIONS,
  validateFileForEvidenceType,
} from "@/lib/evidence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  DatabaseEvidenceType,
  LocationRow,
  ProgramTypeRow,
  TaxonomyRow,
} from "@/lib/supabase/types";

type UploadFormState = {
  title: string;
  keywords: string;
  partnerId: string;
  themeId: string;
  locationId: string;
  programTypeId: string;
  evidenceType: DatabaseEvidenceType;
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
  evidenceType: DatabaseEvidenceType;
};

const initialFormState: UploadFormState = {
  title: "",
  keywords: "",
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

  const selectedEvidenceTypeOption =
    EVIDENCE_TYPE_OPTIONS.find(
      (option) => option.value === formState.evidenceType,
    ) ?? EVIDENCE_TYPE_OPTIONS[0];

  const currentFileAccept = selectedEvidenceTypeOption.accept;
  const selectedEvidenceRequiresFile = selectedEvidenceTypeOption.requiresFile;

  const handleInputChange = <T extends keyof UploadFormState>(
    key: T,
    value: UploadFormState[T],
  ) => {
    setFormState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleEvidenceTypeChange = (value: DatabaseEvidenceType) => {
    handleInputChange("evidenceType", value);
    setSelectedFile(null);
    setFileInputKey((current) => current + 1);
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
        "No Partners/Themes found. Add seed rows in Supabase or create them in Settings.",
      );
      return;
    }

    if (!selectedPartner) {
      setSubmitError("Select a valid Partner before uploading.");
      return;
    }

    const evidenceId = crypto.randomUUID();
    const isNoteEvidence = formState.evidenceType === "note";

    let fileForUpload: File | null = null;

    if (!isNoteEvidence) {
      const fileValidationError = validateFileForEvidenceType(
        selectedFile,
        formState.evidenceType,
      );

      if (fileValidationError) {
        setSubmitError(fileValidationError);
        return;
      }

      if (!selectedFile) {
        setSubmitError("A file is required for this evidence type.");
        return;
      }

      fileForUpload = selectedFile;
    }

    const payload = new FormData();
    payload.set("id", evidenceId);
    payload.set("title", formState.title.trim());
    payload.set("keywords", formState.keywords.trim());
    payload.set("notes", formState.notes.trim());
    payload.set("partnerId", formState.partnerId);
    payload.set("themeId", formState.themeId);
    payload.set("locationId", formState.locationId);
    payload.set("programTypeId", formState.programTypeId);
    payload.set("eventDate", formState.eventDate);
    payload.set("evidenceType", formState.evidenceType);

    if (fileForUpload) {
      payload.set("file", fileForUpload);
    }

    setIsSubmitting(true);

    try {
      const uploadResult = await authenticatedJsonFetch<{
        ok: boolean;
        evidenceId: string;
        quarter: string;
        year: number;
        evidenceType: DatabaseEvidenceType;
      }>("/api/evidence/upload", {
        method: "POST",
        body: payload,
      });

      resetForAnotherUpload();
      setSuccessState({
        evidenceId: uploadResult.evidenceId,
        quarter: uploadResult.quarter,
        year: uploadResult.year,
        evidenceType: uploadResult.evidenceType,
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
          {successState.evidenceType === "note"
            ? "The note evidence record was saved to Supabase SQL without a file upload."
            : "The file upload and `evidence_items` insert both completed."}{" "}
          The new evidence record is ready for later library and verification
          work.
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
        Capture evidence as an uploaded file or plain text note, tag required
        metadata, and save the record into Supabase using the approved CROSS
        data model.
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
            No Partners/Themes found. Add seed rows in Supabase or create them
            in Settings.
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
            <label htmlFor="keywords">Keywords</label>
            <input
              id="keywords"
              maxLength={200}
              onChange={(event) => handleInputChange("keywords", event.target.value)}
              placeholder="Comma-separated keywords"
              type="text"
              value={formState.keywords}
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
                handleEvidenceTypeChange(
                  event.target.value as DatabaseEvidenceType,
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

          {selectedEvidenceRequiresFile ? (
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
          ) : (
            <div className="upload-meta-card">
              <h3>Note evidence</h3>
              <p>
                No file upload is required for <code>note</code> evidence.
                Save will write only to <code>evidence_items</code>.
              </p>
            </div>
          )}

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
              {selectedEvidenceRequiresFile
                ? `Files upload to ${EVIDENCE_BUCKET} using the required evidence/YYYY/Q#/partner_slug/evidence_id/file path pattern.`
                : "Note evidence does not create a Storage object. File metadata columns remain null."}
            </p>
          </div>
        </div>

        {selectedEvidenceRequiresFile && selectedFile ? (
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
            {isSubmitting
              ? selectedEvidenceRequiresFile
                ? "Uploading..."
                : "Saving..."
              : "Save evidence"}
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
