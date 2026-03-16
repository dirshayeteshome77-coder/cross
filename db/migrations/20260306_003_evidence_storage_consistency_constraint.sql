-- CROSS migration: enforce storage metadata consistency by evidence_type
-- Date: 2026-03-06
-- Safe to re-run.

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_evidence_items_storage_consistency'
  ) then
    alter table evidence_items
      add constraint chk_evidence_items_storage_consistency
      check (
        (
          evidence_type = 'note'
          and storage_bucket is null
          and storage_path is null
          and original_filename is null
          and file_mime_type is null
          and file_size is null
        )
        or
        (
          evidence_type in ('photo', 'pdf', 'docx', 'xlsx')
          and storage_bucket is not null
          and storage_path is not null
          and original_filename is not null
          and file_mime_type is not null
          and file_size is not null
        )
      );
  end if;
end
$$;
