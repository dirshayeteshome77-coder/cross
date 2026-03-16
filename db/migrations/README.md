# CROSS SQL Migrations

This folder is the incremental SQL migration log for CROSS.

## Baseline
- `db/schema.sql` remains the canonical base schema script.
- `db/seed_template.sql` remains the optional starter seed script.

## Incremental rule
- Every schema/index/trigger change after baseline must be added here.
- Use lexical ordering:
  - `YYYYMMDD_NNN_description.sql`
  - example: `20260306_001_contract_parity_indexes_and_timestamps.sql`

## Execution order
1. Run `db/schema.sql`
2. Run all files in `db/migrations/` in filename order
3. Optionally run `db/seed_template.sql`

## Authoring guidance
- Make migrations idempotent where practical (`if exists` / `if not exists`).
- Do not rewrite old migration files after they are committed.
- Add a new migration file for every forward change.
