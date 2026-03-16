export type QuarterLabel = "Q1" | "Q2" | "Q3" | "Q4";

export type FileEvidenceType = "photo" | "pdf" | "docx" | "xlsx";
export type EvidenceType = FileEvidenceType;
export type DatabaseEvidenceType = FileEvidenceType | "note";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TaxonomyRow = {
  id: string;
  name: string;
  active: boolean;
  created_at: string;
};

export type LocationRow = TaxonomyRow & {
  parent_id: string | null;
};

export type ProgramTypeRow = TaxonomyRow;

export type ReportSectionRow = TaxonomyRow & {
  sort_order: number;
};

export type EvidenceItemRow = {
  id: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  partner_id: string;
  theme_id: string;
  location_id: string | null;
  program_type_id: string | null;
  evidence_type: DatabaseEvidenceType;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  verified: boolean;
  verified_at: string | null;
  verification_note: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_filename: string | null;
  file_mime_type: string | null;
  file_size: number | null;
  file_hash: string | null;
  created_at: string;
  updated_at: string;
};

type EvidenceItemInsertBase = {
  id?: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  partner_id: string;
  theme_id: string;
  location_id: string | null;
  program_type_id: string | null;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  verified?: boolean;
  verified_at?: string | null;
  verification_note?: string | null;
  created_at?: string;
  updated_at?: string;
  file_hash?: string | null;
};

export type FileEvidenceItemInsertPayload = EvidenceItemInsertBase & {
  evidence_type: FileEvidenceType;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  file_mime_type: string;
  file_size: number;
};

export type NoteEvidenceItemInsertPayload = EvidenceItemInsertBase & {
  evidence_type: "note";
  storage_bucket: null;
  storage_path: null;
  original_filename: null;
  file_mime_type: null;
  file_size: null;
};

export type EvidenceItemInsertPayload =
  | FileEvidenceItemInsertPayload
  | NoteEvidenceItemInsertPayload;

export type EvidenceItemUpdatePayload = {
  title?: string;
  keywords?: string | null;
  notes?: string | null;
  partner_id?: string;
  theme_id?: string;
  location_id?: string | null;
  program_type_id?: string | null;
  evidence_type?: DatabaseEvidenceType;
  event_date?: string;
  quarter?: QuarterLabel;
  year?: number;
  verified?: boolean;
  verified_at?: string | null;
  verification_note?: string | null;
  storage_bucket?: string | null;
  storage_path?: string | null;
  original_filename?: string | null;
  file_mime_type?: string | null;
  file_size?: number | null;
  file_hash?: string | null;
  updated_at?: string;
};

export type EvidenceImportLogStatus =
  | "imported"
  | "skipped_duplicate"
  | "skipped_invalid_metadata"
  | "skipped_unsupported_type"
  | "error";

export type EvidenceImportLogRow = {
  id: string;
  file_path: string;
  file_hash: string | null;
  evidence_item_id: string | null;
  partner: string | null;
  theme: string | null;
  report_section: string | null;
  status: EvidenceImportLogStatus;
  error_message: string | null;
  created_at: string;
};

export type EvidenceImportLogInsertPayload = {
  id?: string;
  file_path: string;
  file_hash?: string | null;
  evidence_item_id?: string | null;
  partner?: string | null;
  theme?: string | null;
  report_section?: string | null;
  status: EvidenceImportLogStatus;
  error_message?: string | null;
  created_at?: string;
};

export type EvidenceLibraryRow = {
  id: string;
  title: string;
  keywords: string | null;
  notes: string | null;
  evidence_type: DatabaseEvidenceType;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  verified: boolean;
  created_at: string;
  partner_id: string;
  theme_id: string;
  location_id: string | null;
  program_type_id: string | null;
  partner_name?: string;
  theme_name?: string;
  location_name?: string | null;
  program_type_name?: string | null;
  has_report_mapping: boolean;
  needs_keywords: boolean;
};

export type EvidenceItemReportSectionRow = {
  evidence_item_id: string;
  report_section_id: string;
};

export type ReportDraftRow = {
  id: string;
  quarter: QuarterLabel;
  year: number;
  filters_json: Json;
  content_json: Json;
  created_at: string;
  updated_at: string;
};

export type ReportDraftInsertPayload = {
  id?: string;
  quarter: QuarterLabel;
  year: number;
  filters_json?: Json;
  content_json?: Json;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      partners: {
        Row: TaxonomyRow;
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      themes: {
        Row: TaxonomyRow;
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      locations: {
        Row: LocationRow;
        Insert: {
          id?: string;
          name: string;
          parent_id?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          parent_id?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      program_types: {
        Row: ProgramTypeRow;
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      report_sections: {
        Row: ReportSectionRow;
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      evidence_items: {
        Row: EvidenceItemRow;
        Insert: EvidenceItemInsertPayload;
        Update: EvidenceItemUpdatePayload;
        Relationships: [];
      };
      evidence_import_log: {
        Row: EvidenceImportLogRow;
        Insert: EvidenceImportLogInsertPayload;
        Update: Partial<EvidenceImportLogInsertPayload>;
        Relationships: [];
      };
      evidence_item_report_sections: {
        Row: EvidenceItemReportSectionRow;
        Insert: EvidenceItemReportSectionRow;
        Update: Partial<EvidenceItemReportSectionRow>;
        Relationships: [];
      };
      report_drafts: {
        Row: ReportDraftRow;
        Insert: ReportDraftInsertPayload;
        Update: Partial<ReportDraftInsertPayload>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
