-- db/schema.sql
-- Initial draft schema for CROSS (Supabase Postgres)
-- Adjust as needed before applying.

create extension if not exists "uuid-ossp";

-- Reference tables
create table if not exists partners (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists themes (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists locations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  parent_id uuid references locations(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists program_types (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists report_sections (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Core evidence table
create table if not exists evidence_items (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  notes text,
  partner_id uuid not null references partners(id),
  theme_id uuid not null references themes(id),
  location_id uuid references locations(id),
  program_type_id uuid references program_types(id),
  evidence_type text not null check (evidence_type in ('photo','pdf','docx','xlsx','note')),
  event_date date not null,
  quarter text not null check (quarter in ('Q1','Q2','Q3','Q4')),
  year int not null,
  verified boolean not null default false,
  verified_at timestamptz,
  verification_note text,
  storage_bucket text,
  storage_path text,
  original_filename text,
  file_mime_type text,
  file_size int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Join table for report section mapping
create table if not exists evidence_item_report_sections (
  evidence_item_id uuid not null references evidence_items(id) on delete cascade,
  report_section_id uuid not null references report_sections(id) on delete cascade,
  primary key (evidence_item_id, report_section_id)
);

-- Report drafts (optional MVP)
create table if not exists report_drafts (
  id uuid primary key default uuid_generate_v4(),
  quarter text not null check (quarter in ('Q1','Q2','Q3','Q4')),
  year int not null,
  filters_json jsonb not null default '{}'::jsonb,
  content_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
