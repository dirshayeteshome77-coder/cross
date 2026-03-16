alter table evidence_items
  add column if not exists file_hash text;

create index if not exists idx_evidence_items_file_hash
  on evidence_items (file_hash)
  where file_hash is not null;

create table if not exists evidence_import_log (
  id uuid primary key default uuid_generate_v4(),
  file_path text not null,
  file_hash text,
  evidence_item_id uuid references evidence_items(id) on delete set null,
  partner text,
  theme text,
  report_section text,
  status text not null check (
    status in (
      'imported',
      'skipped_duplicate',
      'skipped_invalid_metadata',
      'skipped_unsupported_type',
      'error'
    )
  ),
  error_message text,
  created_at timestamptz not null default now()
);

alter table evidence_import_log enable row level security;

create index if not exists idx_evidence_import_log_created_at_desc
  on evidence_import_log (created_at desc);

create index if not exists idx_evidence_import_log_file_hash
  on evidence_import_log (file_hash)
  where file_hash is not null;
