export type QuarterLabel = "Q1" | "Q2" | "Q3" | "Q4";

export type EvidenceType = "photo" | "pdf" | "docx" | "xlsx";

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
  notes: string | null;
  partner_id: string;
  theme_id: string;
  location_id: string | null;
  program_type_id: string | null;
  evidence_type: EvidenceType | "note";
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
  created_at: string;
  updated_at: string;
};

export type EvidenceItemInsertPayload = {
  id: string;
  title: string;
  notes: string | null;
  partner_id: string;
  theme_id: string;
  location_id: string | null;
  program_type_id: string | null;
  evidence_type: EvidenceType;
  event_date: string;
  quarter: QuarterLabel;
  year: number;
  verified: boolean;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  file_mime_type: string;
  file_size: number;
};

export type EvidenceLibraryRow = {
  id: string;
  title: string;
  notes: string | null;
  evidence_type: EvidenceType | "note";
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
        Update: Partial<EvidenceItemInsertPayload> & {
          verified_at?: string | null;
          verification_note?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
