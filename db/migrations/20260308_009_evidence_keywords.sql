-- CROSS migration: add optional evidence keywords
-- Date: 2026-03-08
-- Safe to re-run.

alter table evidence_items
  add column if not exists keywords text;
